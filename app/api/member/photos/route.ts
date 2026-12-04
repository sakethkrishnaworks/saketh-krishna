import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import sharp from 'sharp';
import { activeMember, memberError, MEMBER_PRIVATE_HEADERS } from '../../../../src/lib/memberServer';
import { MAX_PROGRESS_PHOTO_BYTES, photoMonth, PROGRESS_BUCKET } from '../../../../src/lib/memberProgress';
export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const auth = await activeMember(request);
  if (auth.ok === false) return auth.error;
  if (Number(request.headers.get('content-length')) > MAX_PROGRESS_PHOTO_BYTES + 65536) return memberError('Choose an image smaller than 5 MB.', 413);
  const form = await request.formData().catch(() => null);
  const file = form?.get('photo');
  if (!(file instanceof File) || !file.size || file.size > MAX_PROGRESS_PHOTO_BYTES) return memberError('Choose a JPG, PNG or WebP image smaller than 5 MB.');
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return memberError('Use a JPG, PNG or WebP image.');
  if (form.get('consent') !== 'yes') return memberError('Confirm private photo storage before uploading.');
  const month = photoMonth();
  const { data: existing, error: lookupError } = await auth.db.from('member_photos').select('id').eq('user_id', auth.user.id).eq('month', month).maybeSingle();
  if (lookupError) return memberError('Your photo could not be saved. Please retry.', 503);
  if (existing) return memberError('You already added this month’s photo. Remove it first if you want to replace it.', 409);
  let image: Buffer;
  try {
    const original = Buffer.from(await file.arrayBuffer());
    const metadata = await sharp(original, { limitInputPixels: 40000000, animated: false }).metadata();
    if (!['jpeg', 'png', 'webp'].includes(metadata.format ?? '') || (metadata.pages ?? 1) > 1) return memberError('Choose a single JPG, PNG or WebP photo.');
    // Preserve the complete frame, correct orientation, and omit EXIF/location metadata.
    image = await sharp(original, { limitInputPixels: 40000000 }).rotate()
      .resize({ width: 1800, height: 1800, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
  } catch { return memberError('That image could not be opened. Please choose another photo.'); }
  const id = randomUUID();
  const path = `${auth.user.id}/${id}.jpg`;
  const bucket = auth.db.storage.from(PROGRESS_BUCKET);
  const { error: uploadError } = await bucket.upload(path, image, { contentType: 'image/jpeg', upsert: false, cacheControl: '0' });
  if (uploadError) return memberError('Private photo storage is unavailable. Please contact your coach.', 503);
  const { data, error } = await auth.db.from('member_photos').insert({
    id, user_id: auth.user.id, month, object_path: path, consent_at: new Date().toISOString(),
  }).select('id, month, created_at').single();
  if (error) {
    await bucket.remove([path]);
    return memberError(error.code === '23505' ? 'This month’s photo has already been saved.' : 'Your photo could not be saved. Please retry.', error.code === '23505' ? 409 : 503);
  }
  return NextResponse.json({ photo: data }, { status: 201, headers: MEMBER_PRIVATE_HEADERS });
}
