import type { User } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { createServerClient } from './serverSupabase';
import { canLogProgress, CoachingMember } from './memberProgress';

export const MEMBER_PRIVATE_HEADERS = {
  'Cache-Control': 'private, no-store, max-age=0',
  'CDN-Cache-Control': 'no-store',
  'Vary': 'Authorization',
  'X-Content-Type-Options': 'nosniff',
};
export function memberError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status, headers: MEMBER_PRIVATE_HEADERS });
}
type Failure = { ok: false; error: NextResponse };
type MemberAuth = { ok: true; db: NonNullable<ReturnType<typeof createServerClient>>; user: User };
export async function authenticateMember(request: Request): Promise<Failure | MemberAuth> {
  const token = request.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token) return { ok: false, error: memberError('Sign in to open your dashboard.', 401) } as const;
  const db = createServerClient(true);
  if (!db) return { ok: false, error: memberError('Your dashboard is temporarily unavailable.', 503) } as const;
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return { ok: false, error: memberError('Your session has expired. Please sign in again.', 401) } as const;
  return { ok: true, db, user: data.user } as const;
}
export async function activeMember(request: Request): Promise<Failure | (MemberAuth & { member: CoachingMember })> {
  const auth = await authenticateMember(request);
  if (auth.ok === false) return { ok: false, error: auth.error } as const;
  const { data, error } = await auth.db.from('coaching_members').select('*').eq('user_id', auth.user.id).maybeSingle();
  if (error) return { ok: false, error: memberError('Your dashboard is being prepared. Please contact your coach.', 503) } as const;
  if (!data || !canLogProgress(data as CoachingMember)) {
    return { ok: false, error: memberError('Your coach needs to activate your program before you can add progress.', 403) } as const;
  }
  return { ...auth, member: data as CoachingMember } as const;
}
