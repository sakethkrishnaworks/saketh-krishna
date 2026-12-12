import assert from 'node:assert/strict';
import test from 'node:test';
import { NextRequest } from 'next/server';
import { database, loadRoute } from './test-support/routes';
import {
  buildQuotePrompt,
  pickCuratedQuote,
  sanitizeQuote,
} from '../src/lib/motivation';
import {
  isMemberMood,
  memberToday,
  validateCheckinNote,
} from '../src/lib/memberProgress';

const today = memberToday();
const ownerId = 'buyer';
const otherId = 'other-member';
const memberRow = (id: string, name: string, startsOn = today) => ({
  user_id: id,
  consultation_id: `trn_${id}`,
  display_name: name,
  email: `${id}@example.com`,
  program_title: 'Foundation',
  starts_on: startsOn,
  status: 'active',
  created_at: new Date().toISOString(),
});
const request = (path: string, body?: any, method = body === undefined ? 'GET' : 'POST', token = 'test-token') =>
  new NextRequest(`http://localhost${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

async function setup(overrides: Record<string, any[]> = {}) {
  const db: any = database({
    coaching_members: [memberRow(ownerId, 'Asha Rao'), memberRow(otherId, 'Ravi Kumar')],
    member_weights: [],
    member_photos: [],
    member_checkins: [],
    training_bookings: [],
    ...overrides,
  });
  const fixtures = { db, admin: { ok: false, status: 403, message: 'Not an admin' } as any };
  const checkin = await loadRoute('app/api/member/checkin/route.ts', fixtures);
  return { db, fixtures, checkin };
}

test('curated quotes are stable, mood-aware prompts and sanitized provider output', () => {
  const input = { name: 'Asha Rao', mood: 'unmotivated' as const, note: 'slept badly', date: today };
  assert.equal(pickCuratedQuote(input), pickCuratedQuote({ ...input }));
  assert.ok(pickCuratedQuote(input).length > 8);
  const prompt = buildQuotePrompt(input);
  assert.match(prompt, /Asha/);
  assert.match(prompt, /unmotivated/);
  assert.match(prompt, /slept badly/);
  assert.match(prompt, /Maximum 22 words/);
  assert.equal(sanitizeQuote('Quote: “Breathe, then begin.”'), 'Breathe, then begin.');
  assert.equal(sanitizeQuote('   '), null);
  const clipped = sanitizeQuote('word '.repeat(80));
  assert.ok(clipped && clipped.length <= 220);
  assert.equal(isMemberMood('steady'), true);
  assert.equal(isMemberMood('great'), false);
  assert.deepEqual(validateCheckinNote('  slept   badly  '), { note: 'slept badly' });
  assert.deepEqual(validateCheckinNote('   '), { note: null });
  assert.match(validateCheckinNote('x'.repeat(281)).error ?? '', /280/);
});

test('check-in requires a signed-in, active member and validates input', async () => {
  const ctx = await setup();
  assert.equal((await ctx.checkin.GET(request('/api/member/checkin', undefined, 'GET', ''))).status, 401);
  assert.equal((await ctx.checkin.POST(request('/api/member/checkin', { mood: 'steady' }, 'POST', ''))).status, 401);

  assert.equal((await ctx.checkin.GET(request('/api/member/checkin'))).status, 200);
  assert.equal((await ctx.checkin.POST(request('/api/member/checkin', { mood: 'great' }))).status, 400);
  assert.equal((await ctx.checkin.POST(request('/api/member/checkin', { mood: 'steady', note: 'x'.repeat(281) }))).status, 400);
  assert.equal(ctx.db.tables.member_checkins.length, 0);

  ctx.db.tables.coaching_members[0].status = 'paused';
  assert.equal((await ctx.checkin.GET(request('/api/member/checkin'))).status, 403);
  assert.equal((await ctx.checkin.POST(request('/api/member/checkin', { mood: 'steady' }))).status, 403);

  ctx.db.tables.coaching_members[0].status = 'active';
  ctx.db.tables.coaching_members[0].starts_on = '2999-01-01';
  assert.equal((await ctx.checkin.POST(request('/api/member/checkin', { mood: 'steady' }))).status, 403);

  ctx.db.tables.coaching_members.length = 0;
  assert.equal((await ctx.checkin.POST(request('/api/member/checkin', { mood: 'steady' }))).status, 403);
});

test('a check-in is created once per IST day and retries return the saved entry', async () => {
  const ctx = await setup();
  const empty = await (await ctx.checkin.GET(request('/api/member/checkin'))).json();
  assert.equal(empty.eligible, true);
  assert.equal(empty.today, today);
  assert.equal(empty.checkin, null);

  const createdResponse = await ctx.checkin.POST(request('/api/member/checkin', {
    mood: 'motivated',
    note: '  Trained before work.  ',
    userId: otherId,
  }));
  assert.equal(createdResponse.status, 201);
  assert.match(createdResponse.headers.get('Cache-Control') ?? '', /private.*no-store/);
  const created = await createdResponse.json();
  assert.equal(created.created, true);
  assert.equal(created.checkin.user_id, ownerId);
  assert.equal(created.checkin.checkin_on, today);
  assert.equal(created.checkin.mood, 'motivated');
  assert.equal(created.checkin.note, 'Trained before work.');
  assert.equal(created.checkin.quote_source, 'curated');
  assert.ok(created.checkin.quote.length >= 8);
  assert.equal(ctx.db.tables.member_checkins.length, 1);

  const repeated = await ctx.checkin.POST(request('/api/member/checkin', { mood: 'unmotivated' }));
  assert.equal(repeated.status, 200);
  const repeatedData = await repeated.json();
  assert.equal(repeatedData.created, false);
  assert.equal(repeatedData.checkin.id, created.checkin.id);
  assert.equal(repeatedData.checkin.mood, 'motivated');
  assert.equal(ctx.db.tables.member_checkins.length, 1);

  const fetched = await (await ctx.checkin.GET(request('/api/member/checkin'))).json();
  assert.equal(fetched.checkin.id, created.checkin.id);
});

test('AI quotes are used when configured and curated lines are the fallback', async () => {
  const previousKey = process.env.OPENAI_API_KEY;
  const previousFetch = globalThis.fetch;
  try {
    const aiCtx = await setup();
    process.env.OPENAI_API_KEY = 'test-key';
    globalThis.fetch = (async () => new Response(JSON.stringify({
      choices: [{ message: { content: 'Quote: “Test line from the provider.”' } }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })) as typeof fetch;
    const aiResponse = await aiCtx.checkin.POST(request('/api/member/checkin', { mood: 'steady' }));
    assert.equal(aiResponse.status, 201);
    const aiData = await aiResponse.json();
    assert.equal(aiData.checkin.quote_source, 'ai');
    assert.equal(aiData.checkin.quote, 'Test line from the provider.');

    const fallbackCtx = await setup();
    globalThis.fetch = (async () => new Response('provider down', { status: 500 })) as typeof fetch;
    const fallbackResponse = await fallbackCtx.checkin.POST(request('/api/member/checkin', { mood: 'unmotivated' }));
    assert.equal(fallbackResponse.status, 201);
    const fallbackData = await fallbackResponse.json();
    assert.equal(fallbackData.checkin.quote_source, 'curated');
    assert.ok(fallbackData.checkin.quote.length >= 8);
  } finally {
    if (previousKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previousKey;
    globalThis.fetch = previousFetch;
  }
});

test('owners and coaches can read check-in history from the dashboard', async () => {
  const base = {
    checkin_on: today,
    quote_source: 'curated',
    created_at: new Date().toISOString(),
  };
  const ctx = await setup({ member_checkins: [
    { ...base, id: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee', user_id: ownerId, mood: 'steady', note: null, quote: 'Steady is not slow. Steady is how things last.' },
    { ...base, id: 'bbbbbbbb-cccc-dddd-eeee-ffffffffffff', user_id: otherId, mood: 'unmotivated', note: 'Low sleep.', quote: 'Low energy is information, not a verdict.' },
  ] });
  const dashboard = await loadRoute('app/api/member/route.ts', ctx.fixtures);

  const ownView = await (await dashboard.GET(request('/api/member'))).json();
  assert.equal(ownView.checkinsReady, true);
  assert.equal(ownView.checkins.length, 1);
  assert.equal(ownView.checkins[0].mood, 'steady');

  assert.equal((await dashboard.GET(request(`/api/member?userId=${otherId}`))).status, 403);
  ctx.fixtures.admin = { ok: true, userId: 'coach' };
  const coachResponse = await dashboard.GET(request(`/api/member?userId=${otherId}`));
  assert.equal(coachResponse.status, 200);
  const coachView = await coachResponse.json();
  assert.equal(coachView.member.display_name, 'Ravi Kumar');
  assert.equal(coachView.checkins[0].quote, 'Low energy is information, not a verdict.');
  assert.equal(coachView.checkins[0].note, 'Low sleep.');
});
