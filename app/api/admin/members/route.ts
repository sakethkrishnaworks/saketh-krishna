import {createHash} from 'node:crypto';
import {coachingUpdate} from '../../../../src/lib/email';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '../../../../src/lib/serverAuth';
import { createServerClient } from '../../../../src/lib/serverSupabase';
import { memberError, MEMBER_PRIVATE_HEADERS } from '../../../../src/lib/memberServer';
import { isCalendarDate } from '../../../../src/lib/memberProgress';

async function adminContext(request: Request) {
  const admin = await requireAdmin(request);
  if (!admin.ok) return { error: memberError(admin.message, admin.status) } as const;
  const db = createServerClient(true);
  if (!db) return { error: memberError('Member management is unavailable.', 503) } as const;
  return { db, admin } as const;
}
export async function GET(request: NextRequest) {
  const ctx = await adminContext(request);
  if (ctx.error) return ctx.error;
  const [members, consultations] = await Promise.all([
    ctx.db.from('coaching_members').select('*').order('created_at', { ascending: false }).limit(500),
    ctx.db.from('training_bookings').select('id, client_name, user_id, package_title, session_date').eq('status', 'attended').order('session_date', { ascending: false }).limit(500),
  ]);
  if (members.error || consultations.error) return memberError('Member setup is incomplete. Run scripts/member-dashboard-migration.sql in the Supabase SQL editor.', 503);
  return NextResponse.json({ members: members.data ?? [], consultations: consultations.data ?? [] }, { headers: MEMBER_PRIVATE_HEADERS });
}
export async function POST(request: NextRequest) {
  const ctx = await adminContext(request);
  if (ctx.error) return ctx.error;
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const title = typeof body?.programTitle === 'string' ? body.programTitle.trim() : '';
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || !title || title.length > 120 || !isCalendarDate(body?.startsOn) || typeof body?.consultationId !== 'string') return memberError('Enter a registered email, program name, start date and attended consultation.');
  const { data: consultation, error: bookingError } = await ctx.db.from('training_bookings').select('id, user_id, client_name, status').eq('id', body.consultationId).maybeSingle();
  if (bookingError) return memberError('Consultation could not be checked.', 503);
  if (!consultation || consultation.status !== 'attended') return memberError('Dashboard access requires an attended consultation.', 409);
  let user: { id: string; email?: string } | undefined;
  if (consultation.user_id) {
    const { data, error } = await ctx.db.auth.admin.getUserById(consultation.user_id);
    if (error) return memberError('This consultation’s account could not be found.', 409);
    user = data.user;
    if (user?.email?.toLowerCase() !== email) return memberError('Use the email belonging to this consultation’s signed-in account.', 409);
  } else {
    // Guest consultations are explicitly linked by the coach to an existing Google account.
    for (let page = 1; page <= 10; page++) {
      const { data, error } = await ctx.db.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) return memberError('Registered accounts could not be checked.', 503);
      const accounts: Array<{ id: string; email?: string }> = data?.users ?? [];
      user = accounts.find(entry => entry.email?.toLowerCase() === email);
      if (user || accounts.length < 1000) break;
    }
  }
  if (!user) return memberError('Ask the client to sign in with Google once, then activate their registered email.', 409);
  // Legacy/manual onboarding remains available when no recommendation was issued.
  const folder='followup/'+consultation.id;
  const bucket=ctx.db.storage.from('coaching-private');
  const records=await bucket.list(folder);
  if(records.error)return memberError('Unable to verify onboarding prerequisites.',503);
  if(records.data.some(f=>f.name==='offer.json')){
    if(!records.data.some(f=>f.name==='order.json'))return memberError('Awaiting plan payment.',409);
    const file=await bucket.download(folder+'/order.json');
    if(!file.data)return memberError('Unable to verify the order.',503);
    const order=JSON.parse(await file.data.text());
    if(user.id!==order.buyer)return memberError('Activate the registered account that purchased this plan.',409);
    const purchase=await ctx.db.from('purchases').select('id,product_kind').eq('razorpay_order_id',order.id)
      .eq('user_id',user.id).eq('status','paid').maybeSingle();
    if(!purchase.data)return memberError('Verified plan payment required.',409);
    if(purchase.data.product_kind==='diet'){
      const key=createHash('sha256').update(purchase.data.id).digest('hex');
      const intake=await bucket.list('diet-intakes/'+key);
      if(!intake.data?.some(f=>f.name==='submitted.json'))return memberError('Awaiting the completed diet questionnaire.',409);
    }
  }
  const { data, error } = await ctx.db.from('coaching_members').insert({
    user_id: user.id, consultation_id: consultation.id, display_name: consultation.client_name,
    email, program_title: title, starts_on: body.startsOn, status: 'active', enrolled_by: ctx.admin.userId,
  }).select('*').single();
  if (error) return memberError(error.code === '23505' ? 'This client or consultation already has a dashboard.' : 'Dashboard could not be activated. Check member setup.', error.code === '23505' ? 409 : 503);
  await coachingUpdate(email,'Your coaching dashboard is active',
    title+' starts on '+body.startsOn+'. Open My training to check in and track your progress.',consultation.id+'-active').catch(()=>null);
  return NextResponse.json({ member: data }, { status: 201, headers: MEMBER_PRIVATE_HEADERS });
}
export async function PATCH(request: NextRequest) {
  const ctx = await adminContext(request);
  if (ctx.error) return ctx.error;
  const body = await request.json().catch(() => null);
  if (typeof body?.userId !== 'string' || !['active', 'paused'].includes(body?.status)) return memberError('Choose a member and a valid access status.');
  const { data, error } = await ctx.db.from('coaching_members').update({ status: body.status }).eq('user_id', body.userId).select('user_id, status').maybeSingle();
  if (error) return memberError('Member access could not be updated.', 503);
  if (!data) return memberError('Member not found.', 404);
  return NextResponse.json({ member: data }, { headers: MEMBER_PRIVATE_HEADERS });
}
