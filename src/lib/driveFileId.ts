export function driveFileId(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (
      url.protocol !== 'https:' || url.hostname !== 'drive.google.com' ||
      url.port || url.username || url.password || url.hash
    ) return null;

    const pathMatch = url.pathname.match(/^\/file\/d\/([A-Za-z0-9_-]{10,200})(?:\/(?:view|preview))?\/?$/);
    if (pathMatch) return url.searchParams.has('id') ? null : pathMatch[1];
    if (url.pathname !== '/open' && url.pathname !== '/uc') return null;
    const ids = url.searchParams.getAll('id');
    return ids.length === 1 && /^[A-Za-z0-9_-]{10,200}$/.test(ids[0]) ? ids[0] : null;
  } catch {
    return null;
  }
}
