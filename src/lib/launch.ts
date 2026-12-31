export const opensAt = Date.parse('2026-12-31T18:00:00+05:30');

export function launchPending(path: string, now: number) {
  return now < opensAt && !/^\/(admin|api|_next|launch)(\/|$)/.test(path);
}

export function clockParts(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, '0'));
}
