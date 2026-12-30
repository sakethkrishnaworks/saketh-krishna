import {paidSakethBooking} from '../../../src/lib/dietIntake';
import { NextRequest, NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { authenticateMember, memberError, MEMBER_PRIVATE_HEADERS } from '../../../src/lib/memberServer';
import { memberToday, MemberConsultation } from '../../../src/lib/memberProgress';
import { SAKETH_CONSULTATION_ID, normalizeCoachId } from '../../../src/lib/training';
import { requireAdmin } from '../../../src/lib/serverAuth';
export const dynamic = 'force-dynamic';

const CONSULTATION_STATUSES = ['confirmed', 'attended', 'no_show', 'cancelled'] as const;

function mapConsultation(row: any): MemberConsultation {
  const status = CONSULTATION_STATUSES.includes(row?.status) ? row.status : 'cancelled';
  return {
    dietIntake: paidSakethBooking(row),
    id: String(row?.id ?? ''),
    coachId: normalizeCoachId(row?.coach_id, row?.package_id === SAKETH_CONSULTATION_ID ? 'saketh' : 'akash'),
    packageTitle: String(row?.package_title ?? 'Training consultation'),
    date: String(row?.session_date ?? ''),
    time: String(row?.session_time ?? ''),
    status,
    depositAmount: Number(row?.deposit_amount ?? 0),
    refundStatus: String(row?.refund_status ?? 'not_due'),
    meetingLink: row?.meeting_link ? String(row.meeting_link) : null,
    meetingSentAt: row?.meeting_sent_at ?? null,
    createdAt: row?.created_at ?? null,
  };
}

/**
 * A client's own consultations, linked by account id first and by the email
 * captured at guest checkout second. training_bookings stays admin-only under
 * RLS; this service-role read is scoped to the authenticated account.
 */
async function loadConsultations(
  db: SupabaseClient,
  userId: string,
  email: string | undefined
): Promise<MemberConsultation[]> {
  const [byUser, byEmail] = await Promise.all([
    db
      .from('training_bookings')
      .select('*')
      .eq('user_id', userId)
      .in('status', CONSULTATION_STATUSES)
      .order('session_date', { ascending: false })
      .limit(30),
    email
      ? db
          .from('training_bookings')
          .select('*')
          .is('user_id', null)
          .eq('client_email', email.trim().toLowerCase())
          .in('status', CONSULTATION_STATUSES)
          .order('session_date', { ascending: false })
          .limit(30)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (byUser.error) {
    console.error('Member consultation lookup failed:', byUser.error);
  }
  if (byEmail.error) {
    // The email columns are optional during a rolling migration.
    console.info('Member consultation email lookup skipped:', byEmail.error.message);
  }

  const merged = new Map<string, MemberConsultation>();
  for (const row of [...(byUser.data ?? []), ...(byEmail.data ?? [])]) {
    const entry = mapConsultation(row);
    if (entry.id) merged.set(entry.id, entry);
  }
  return [...merged.values()].sort(
    (a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time)
  );
}

export async function GET(request: NextRequest) {
  const auth = await authenticateMember(request);
  if (auth.ok === false) return auth.error;
  const userId = request.nextUrl.searchParams.get('userId') || auth.user.id;
  if (userId !== auth.user.id) {
    const admin = await requireAdmin(request);
    if (!admin.ok) return memberError('You cannot view another member’s progress.', 403);
  }
  const { data: member, error } = await auth.db.from('coaching_members').select('*').eq('user_id', userId).maybeSingle();
  if (error) return memberError('Your dashboard is being prepared. Please contact your coach.', 503);

  // A client only sees their own consultations; coaches already have the
  // full training console and do not need them in this response.
  const consultations = userId === auth.user.id
    ? await loadConsultations(auth.db, auth.user.id, auth.user.email)
    : [];

  if (!member) {
    return NextResponse.json(
      { member: null, weights: [], photos: [], checkins: [], checkinsReady: false, consultations, today: memberToday() },
      { headers: MEMBER_PRIVATE_HEADERS }
    );
  }

  const [weights, photos, checkins] = await Promise.all([
    auth.db.from('member_weights').select('id, logged_on, weight_kg').eq('user_id', userId).order('logged_on', { ascending: false }).limit(366),
    auth.db.from('member_photos').select('id, month, created_at').eq('user_id', userId).order('month', { ascending: false }).limit(60),
    auth.db.from('member_checkins').select('id, user_id, checkin_on, mood, note, quote, quote_source, created_at').eq('user_id', userId).order('checkin_on', { ascending: false }).limit(30),
  ]);
  if (weights.error || photos.error) return memberError('Progress could not be loaded. Please try again.', 503);
  // Check-ins are additive: if that migration has not been run yet, the rest of
  // the dashboard must keep working instead of returning an error.
  return NextResponse.json({ member, weights: (weights.data ?? []).map(row => ({ ...row, weight_kg: Number(row.weight_kg) })).reverse(), photos: photos.data ?? [], checkins: checkins.error ? [] : checkins.data ?? [], checkinsReady: !checkins.error, consultations, today: memberToday() }, { headers: MEMBER_PRIVATE_HEADERS });
}
