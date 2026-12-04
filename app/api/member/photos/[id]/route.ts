import { NextRequest, NextResponse } from 'next/server';
import { authenticateMember, memberError, MEMBER_PRIVATE_HEADERS } from '../../../../../src/lib/memberServer';
import { PROGRESS_BUCKET } from '../../../../../src/lib/memberProgress';
import { requireAdmin } from '../../../../../src/lib/serverAuth';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ id: string }> };

async function getPhoto(request: NextRequest, context: Context, ownerOnly: boolean) {
  const auth = await authenticateMember(request);
  if (auth.ok === false) return { ok: false, error: auth.error } as const;
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, error: memberError('Photo not found.', 404) } as const;
  const { data: photo, error } = await auth.db.from('member_photos').select('*').eq('id', id).maybeSingle();
  if (error) return { ok: false, error: memberError('Photo is temporarily unavailable.', 503) } as const;
  if (!photo) return { ok: false, error: memberError('Photo not found.', 404) } as const;
  if (photo.user_id !== auth.user.id) {
    if (ownerOnly) return { ok: false, error: memberError('Photo not found.', 404) } as const;
    const admin = await requireAdmin(request);
    if (!admin.ok) return { ok: false, error: memberError('Photo not found.', 404) } as const;
  }
  if (!photo.object_path.startsWith(`${photo.user_id}/`) || photo.object_path.includes('..')) return { ok: false, error: memberError('Photo not found.', 404) } as const;
  return { ...auth, photo } as const;
}
export async function GET(request: NextRequest, context: Context) {
  const result = await getPhoto(request, context, false);
  if (result.ok === false) return result.error;
  const { data, error } = await result.db.storage.from(PROGRESS_BUCKET).download(result.photo.object_path);
  if (error || !data) return memberError('This photo could not be opened. Please retry.', 503);
  return new NextResponse(new Uint8Array(await data.arrayBuffer()), { headers: {
    ...MEMBER_PRIVATE_HEADERS, 'Content-Type': 'image/jpeg', 'Content-Disposition': 'inline; filename="progress.jpg"',
    'Cross-Origin-Resource-Policy': 'same-origin',
  } });
}
export async function DELETE(request: NextRequest, context: Context) {
  const result = await getPhoto(request, context, true);
  if (result.ok === false) return result.error;
  const { error: storageError } = await result.db.storage.from(PROGRESS_BUCKET).remove([result.photo.object_path]);
  if (storageError) return memberError('The photo could not be removed. Please retry.', 503);
  const { error } = await result.db.from('member_photos').delete().eq('id', result.photo.id).eq('user_id', result.user.id);
  if (error) return memberError('The photo was removed but the gallery could not refresh. Please retry.', 503);
  return NextResponse.json({ deleted: true }, { headers: MEMBER_PRIVATE_HEADERS });
}
