// Keep production OAuth independent of stale deployment environment variables.
export function loginRedirect(origin: string): string {
  const url = new URL(origin);
  if (['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) return url.origin + '/';
  return 'https://fitkaizen.in/';
}
