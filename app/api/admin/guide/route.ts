import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {requireAdmin} from '../../../../src/lib/serverAuth';
import {memberError, MEMBER_PRIVATE_HEADERS} from '../../../../src/lib/memberServer';

export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return memberError(auth.message, auth.status);
  const name = 'FitKaizen-Illustrated-Admin-Guide.pdf';
  try {
    const bytes = await readFile(join(process.cwd(), 'private', name));
    return new Response(new Uint8Array(bytes), {headers: {
      ...MEMBER_PRIVATE_HEADERS,
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'inline; filename="' + name + '"',
    }});
  } catch {
    return memberError('The admin guide is currently unavailable.', 503);
  }
}
