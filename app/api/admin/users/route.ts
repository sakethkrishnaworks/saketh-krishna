import { requireAdmin } from '../../../../src/lib/serverAuth';
import { createServerClient } from '../../../../src/lib/serverSupabase';
import { memberError, MEMBER_PRIVATE_HEADERS } from '../../../../src/lib/memberServer';

export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return memberError(auth.message, auth.status);
  const db = createServerClient(true);
  const unavailable = () => memberError('The user directory is unavailable. Please retry.', 503);
  if (!db) return unavailable();
  try {
    const users = new Map<string, {id:string; name:string; email:string; joined:string; lastSignIn:string|null}>();
    for (let page = 1; ; page++) {
      const { data, error } = await db.auth.admin.listUsers({ page, perPage: 500 });
      if (error) return unavailable();
      for (const user of data.users) {
        if (user.is_anonymous) continue;
        const name = user.user_metadata?.full_name || user.user_metadata?.name;
        users.set(user.id, {
          id: user.id, name: typeof name === 'string' ? name.trim() : '',
          email: user.email || '', joined: user.created_at, lastSignIn: user.last_sign_in_at || null,
        });
      }
      if (!data.users.length || (!('nextPage' in data && data.nextPage) && data.users.length < 500)) break;
    }
    const rows = [...users.values()].sort((a,b)=>Date.parse(b.joined)-Date.parse(a.joined));
    return Response.json({users:rows}, {headers:MEMBER_PRIVATE_HEADERS});
  } catch { return unavailable(); }
}
