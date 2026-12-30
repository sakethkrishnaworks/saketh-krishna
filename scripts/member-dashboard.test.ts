import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import { NextRequest } from 'next/server';
import { database, loadRoute } from './test-support/routes';
import { canLogProgress, memberToday, photoMonth, validateWeight } from '../src/lib/memberProgress';

const today = memberToday();
const ownerId = 'buyer';
const photoId = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
const request = (path: string, body?: any, method = body === undefined ? 'GET' : 'POST', token = 'test-token') => new NextRequest(`http://localhost${path}`, {
  method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
  ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
});
async function setup() {
  const db: any = database({
    coaching_members: [{ user_id: ownerId, consultation_id: 'trn_test', display_name: 'Client', email: 'client@example.com', program_title: 'Foundation', starts_on: today.slice(0, 7) + '-01', status: 'active' }],
    member_weights: [], member_photos: [], training_bookings: [{ id: 'trn_test', user_id: ownerId, client_name: 'Client', status: 'attended' }],
  });
  const files = new Map<string, Uint8Array>();
  db.storage = { from: (bucket: string) => {
    if(bucket==='coaching-private')return {list:async()=>({data:[],error:null})};
    assert.equal(bucket, 'member-progress');
    return {
      upload: async (path: string, bytes: Uint8Array) => { files.set(path, bytes); return { error: null }; },
      download: async (path: string) => ({ data: files.has(path) ? new Blob([files.get(path)! as BlobPart], { type: 'image/jpeg' }) : null, error: null }),
      remove: async (paths: string[]) => { paths.forEach(path => files.delete(path)); return { error: null }; },
    };
  } };
  db.auth.admin = { getUserById: async () => ({ data: { user: { id: ownerId, email: 'client@example.com' } }, error: null }) };
  const fixtures = { db, admin: { ok: false, status: 403, message: 'Not an admin' } as any };
  const [dashboard, weights, photos, photo, admin] = await Promise.all([
    loadRoute('app/api/member/route.ts', fixtures), loadRoute('app/api/member/weights/route.ts', fixtures),
    loadRoute('app/api/member/photos/route.ts', fixtures), loadRoute('app/api/member/photos/[id]/route.ts', fixtures),
    loadRoute('app/api/admin/members/route.ts', fixtures),
  ]);
  return { db, files, fixtures, dashboard, weights, photos, photo, admin };
}
async function photoRequest(consent = 'yes', invalid = false) {
  const form = new FormData();
  const image = invalid ? Buffer.from('This is not an image') : await sharp({ create: { width: 2400, height: 1200, channels: 3, background: '#333333' } }).jpeg().withMetadata().toBuffer();
  form.set('photo', new File([image], 'progress.jpg', { type: 'image/jpeg' }));
  form.set('consent', consent);
  return new NextRequest('http://localhost/api/member/photos', { method: 'POST', headers: { Authorization: 'Bearer test-token' }, body: form });
}

test('dashboard and logging reject unauthenticated requests', async () => {
  const ctx = await setup();
  assert.equal((await ctx.dashboard.GET(request('/api/member', undefined, 'GET', ''))).status, 401);
  assert.equal((await ctx.weights.POST(request('/api/member/weights', { date: today, weight: 72 }, 'POST', ''))).status, 401);
});
test('clients cannot read another client’s dashboard or activate their own access', async () => {
  const ctx = await setup();
  assert.equal((await ctx.dashboard.GET(request('/api/member?userId=another-client'))).status, 403);
  assert.equal((await ctx.admin.POST(request('/api/admin/members', {}))).status, 403);
});
test('unactivated or paused clients cannot log weights or upload photos', async () => {
  const ctx = await setup();
  ctx.db.tables.coaching_members[0].status = 'paused';
  assert.equal((await ctx.weights.POST(request('/api/member/weights', { date: today, weight: 72 }))).status, 403);
  assert.equal((await ctx.photos.POST(await photoRequest())).status, 403);
  ctx.db.tables.coaching_members.length = 0;
  const dashboard = await ctx.dashboard.GET(request('/api/member'));
  assert.equal((await dashboard.json()).member, null);
  assert.equal((await ctx.weights.POST(request('/api/member/weights', { date: today, weight: 72 }))).status, 403);
});
test('daily logging upserts one owned entry per day and ignores a forged owner', async () => {
  const ctx = await setup();
  for (const weight of [72.2, 72.35]) assert.equal((await ctx.weights.POST(request('/api/member/weights', { date: today, weight, userId: 'victim' }))).status, 200);
  assert.equal(ctx.db.tables.member_weights.length, 1);
  assert.equal(ctx.db.tables.member_weights[0].user_id, ownerId);
  assert.equal(ctx.db.tables.member_weights[0].weight_kg, 72.35);
  const dashboard = await (await ctx.dashboard.GET(request('/api/member'))).json();
  assert.equal(dashboard.weights[0].weight_kg, 72.35);
});
test('invalid values, dates before enrolment and future dates are rejected', async () => {
  const ctx = await setup();
  for (const body of [{ date: today, weight: '72' }, { date: today, weight: -1 }, { date: today, weight: 501 }, { date: today, weight: 72.345 }, { date: '2100-01-01', weight: 72 }, { date: '2020-01-01', weight: 72 }, { date: '2026-02-30', weight: 72 }]) {
    assert.equal((await ctx.weights.POST(request('/api/member/weights', body))).status, 400);
  }
  assert.equal(ctx.db.tables.member_weights.length, 0);
});
test('one private photo per month, consent, full-frame resizing and metadata removal', async () => {
  const ctx = await setup();
  assert.equal((await ctx.photos.POST(await photoRequest('no'))).status, 400);
  assert.equal((await ctx.photos.POST(await photoRequest('yes', true))).status, 400);
  const response = await ctx.photos.POST(await photoRequest());
  assert.equal(response.status, 201);
  const data = await response.json();
  assert.equal(data.photo.month, photoMonth());
  assert.equal(ctx.files.size, 1);
  const metadata = await sharp([...ctx.files.values()][0]).metadata();
  assert.equal(metadata.width, 1800); assert.equal(metadata.height, 900); assert.equal(metadata.exif, undefined);
  assert.equal((await ctx.photos.POST(await photoRequest())).status, 409);
  assert.equal(ctx.files.size, 1);
});
test('private photo reads are owner/admin only, and only the owner may delete', async () => {
  const ctx = await setup();
  ctx.db.tables.member_photos.push({ id: photoId, user_id: 'someone-else', object_path: 'someone-else/photo.jpg', month: photoMonth() });
  ctx.files.set('someone-else/photo.jpg', new Uint8Array([1, 2, 3]));
  const params = { params: Promise.resolve({ id: photoId }) };
  assert.equal((await ctx.photo.GET(request(`/api/member/photos/${photoId}`), params)).status, 404);
  assert.equal((await ctx.photo.DELETE(request(`/api/member/photos/${photoId}`, undefined, 'DELETE'), params)).status, 404);
  ctx.fixtures.admin = { ok: true, userId: 'coach' };
  const photo = await ctx.photo.GET(request(`/api/member/photos/${photoId}`), params);
  assert.equal(photo.status, 200); assert.match(photo.headers.get('Cache-Control')!, /private.*no-store/);
  assert.equal((await ctx.photo.DELETE(request(`/api/member/photos/${photoId}`, undefined, 'DELETE'), params)).status, 404);
  ctx.db.tables.member_photos[0].user_id = ownerId;
  ctx.db.tables.member_photos[0].object_path = `${ownerId}/photo.jpg`;
  ctx.files.set(`${ownerId}/photo.jpg`, new Uint8Array([1]));
  assert.equal((await ctx.photo.DELETE(request(`/api/member/photos/${photoId}`, undefined, 'DELETE'), params)).status, 200);
  assert.equal(ctx.db.tables.member_photos.length, 0); assert.equal(ctx.files.has(`${ownerId}/photo.jpg`), false);
});
test('coach activation requires attendance and the consultation’s correct registered account', async () => {
  const ctx = await setup(); ctx.fixtures.admin = { ok: true, userId: 'coach' };
  ctx.db.tables.coaching_members.length = 0;
  const details = { consultationId: 'trn_test', email: 'client@example.com', programTitle: 'Foundation', startsOn: today };
  ctx.db.tables.training_bookings[0].status = 'confirmed';
  assert.equal((await ctx.admin.POST(request('/api/admin/members', details))).status, 409);
  ctx.db.tables.training_bookings[0].status = 'attended';
  assert.equal((await ctx.admin.POST(request('/api/admin/members', { ...details, email: 'victim@example.com' }))).status, 409);
  assert.equal((await ctx.admin.POST(request('/api/admin/members', details))).status, 201);
  assert.equal(ctx.db.tables.coaching_members[0].user_id, ownerId);
});
test('business-day boundaries and program starts use IST consistently', () => {
  assert.equal(memberToday(new Date('2026-12-04T20:00:00Z')), '2026-12-05');
  assert.equal(photoMonth('2027-01-01'), '2027-01-01');
  assert.equal(validateWeight('2026-12-05', 72.1, '2026-12-05', '2026-12-05'), null);
  assert.equal(canLogProgress({ status: 'active', starts_on: '2027-01-01' } as any, '2026-12-05'), false);
});


test('an owner can view, remove and replace a monthly photo without public URLs', async () => {
  const ctx = await setup();
  const saved = await (await ctx.photos.POST(await photoRequest())).json();
  const params = { params: Promise.resolve({ id: saved.photo.id }) };
  const image = await ctx.photo.GET(request(`/api/member/photos/${saved.photo.id}`), params);
  assert.equal(image.status, 200);
  assert.equal(image.headers.get('Content-Type'), 'image/jpeg');
  assert.match(image.headers.get('Cache-Control')!, /no-store/);
  assert.equal((await ctx.photo.DELETE(request(`/api/member/photos/${saved.photo.id}`, undefined, 'DELETE'), params)).status, 200);
  assert.equal((await ctx.photos.POST(await photoRequest())).status, 201);
});

test('confirmed consultations appear before activation and remain scoped to the client', async () => {
  const ctx = await setup();
  ctx.db.tables.coaching_members.length = 0;
  ctx.db.tables.training_bookings = [
    {id:'own',user_id:ownerId,coach_id:'saketh',status:'confirmed',session_date:today},
    {id:'other',user_id:'someone-else',status:'confirmed',session_date:today},
    {id:'unpaid',user_id:ownerId,status:'pending_payment',session_date:today},
  ];
  const response = await ctx.dashboard.GET(request('/api/member'));
  const result = await response.json();
  assert.equal(response.status,200);
  assert.equal(result.member,null);
  assert.deepEqual(result.consultations.map(({id,status,coachId}:any)=>[id,status,coachId]),[['own','confirmed','saketh']]);
});
