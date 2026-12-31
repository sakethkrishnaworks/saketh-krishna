const launch = Date.parse('2027-01-01T00:00:00+05:30');

export function sinceLaunch(timestamp?: string | null) {
  return !!timestamp && Date.parse(timestamp) >= launch;
}

export function indiaSalesDate(timestamp: string | number) {
  const time = typeof timestamp === 'number' ? timestamp : Date.parse(timestamp);
  return Number.isFinite(time) ? new Date(time + 330 * 60_000).toISOString().slice(0, 10) : '';
}
