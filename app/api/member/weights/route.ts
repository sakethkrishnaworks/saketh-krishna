import { NextRequest, NextResponse } from 'next/server';
import { activeMember, memberError, MEMBER_PRIVATE_HEADERS } from '../../../../src/lib/memberServer';
import { validateWeight } from '../../../../src/lib/memberProgress';

export async function POST(request: NextRequest) {
  const auth = await activeMember(request);
  if (auth.ok === false) return auth.error;
  const body = await request.json().catch(() => null);
  const issue = validateWeight(body?.date, body?.weight, auth.member.starts_on);
  if (issue) return memberError(issue);
  const { data, error } = await auth.db.from('member_weights').upsert({
    user_id: auth.user.id, logged_on: body.date, weight_kg: body.weight, updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id,logged_on' }).select('id, logged_on, weight_kg').single();
  if (error) return memberError('Your weight could not be saved. Please retry.', 503);
  return NextResponse.json({ entry: data }, { headers: MEMBER_PRIVATE_HEADERS });
}
