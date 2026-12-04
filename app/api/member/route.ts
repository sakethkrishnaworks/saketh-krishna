import { NextRequest, NextResponse } from 'next/server';
import { authenticateMember, memberError, MEMBER_PRIVATE_HEADERS } from '../../../src/lib/memberServer';
import { memberToday } from '../../../src/lib/memberProgress';
import { requireAdmin } from '../../../src/lib/serverAuth';
export const dynamic = 'force-dynamic';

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
  if (!member) return NextResponse.json({ member: null, weights: [], photos: [], today: memberToday() }, { headers: MEMBER_PRIVATE_HEADERS });
  const [weights, photos] = await Promise.all([
    auth.db.from('member_weights').select('id, logged_on, weight_kg').eq('user_id', userId).order('logged_on', { ascending: false }).limit(366),
    auth.db.from('member_photos').select('id, month, created_at').eq('user_id', userId).order('month', { ascending: false }).limit(60),
  ]);
  if (weights.error || photos.error) return memberError('Progress could not be loaded. Please try again.', 503);
  return NextResponse.json({ member, weights: (weights.data ?? []).map(row => ({ ...row, weight_kg: Number(row.weight_kg) })).reverse(), photos: photos.data ?? [], today: memberToday() }, { headers: MEMBER_PRIVATE_HEADERS });
}
