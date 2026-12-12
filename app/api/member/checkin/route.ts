import { NextRequest, NextResponse } from 'next/server';
import { activeMember, memberError, MEMBER_PRIVATE_HEADERS } from '../../../../src/lib/memberServer';
import { isMemberMood, memberToday, validateCheckinNote } from '../../../../src/lib/memberProgress';
import { generateMoodQuote } from '../../../../src/lib/motivationServer';

export const dynamic = 'force-dynamic';

const CHECKIN_COLUMNS = 'id, user_id, checkin_on, mood, note, quote, quote_source, created_at';
type MemberDb = Extract<Awaited<ReturnType<typeof activeMember>>, { ok: true }>['db'];

function unavailable(error: { code?: string } | null) {
  return memberError(
    error?.code === '42P01'
      ? 'Daily check-in is being prepared. Run scripts/member-checkin-migration.sql in the Supabase SQL editor.'
      : 'Daily check-in is temporarily unavailable. Please retry.',
    503
  );
}

async function findToday(db: MemberDb, userId: string, today: string) {
  return db
    .from('member_checkins')
    .select(CHECKIN_COLUMNS)
    .eq('user_id', userId)
    .eq('checkin_on', today)
    .maybeSingle();
}

export async function GET(request: NextRequest) {
  const auth = await activeMember(request);
  if (auth.ok === false) return auth.error;
  const today = memberToday();
  const { data, error } = await findToday(auth.db, auth.user.id, today);
  if (error) return unavailable(error);
  return NextResponse.json(
    { eligible: true, today, checkin: data ?? null },
    { headers: MEMBER_PRIVATE_HEADERS }
  );
}

export async function POST(request: NextRequest) {
  const auth = await activeMember(request);
  if (auth.ok === false) return auth.error;
  const body = await request.json().catch(() => null);
  if (!isMemberMood(body?.mood)) return memberError('Choose how your day felt.');
  const { note, error: noteError } = validateCheckinNote(body?.note);
  if (noteError) return memberError(noteError);

  const today = memberToday();
  const existing = await findToday(auth.db, auth.user.id, today);
  if (existing.error) return unavailable(existing.error);
  // One entry per IST day. Re-opening the popup or a retried request returns
  // the saved check-in instead of generating a second quote.
  if (existing.data) {
    return NextResponse.json(
      { checkin: existing.data, created: false },
      { headers: MEMBER_PRIVATE_HEADERS }
    );
  }

  const generated = await generateMoodQuote({
    name: auth.member.display_name,
    mood: body.mood,
    note,
    date: today,
  });
  const { data, error } = await auth.db
    .from('member_checkins')
    .insert({
      user_id: auth.user.id,
      checkin_on: today,
      mood: body.mood,
      note,
      quote: generated.quote,
      quote_source: generated.source,
    })
    .select(CHECKIN_COLUMNS)
    .single();

  if (error) {
    if (error.code === '23505') {
      const raced = await findToday(auth.db, auth.user.id, today);
      if (raced.error) return unavailable(raced.error);
      if (raced.data) {
        return NextResponse.json(
          { checkin: raced.data, created: false },
          { headers: MEMBER_PRIVATE_HEADERS }
        );
      }
    }
    return memberError('Your check-in could not be saved. Please retry.', 503);
  }

  return NextResponse.json(
    { checkin: data, created: true },
    { status: 201, headers: MEMBER_PRIVATE_HEADERS }
  );
}
