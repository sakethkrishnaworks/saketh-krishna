import type { TrainingSlot } from '../types';

export function isAvailabilityRange(start: string | null, end: string | null): boolean {
  if (!start || !end) return false;
  for (const value of [start, end]) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(`${value}T00:00:00Z`);
    if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) return false;
  }
  const days = (Date.parse(end) - Date.parse(start)) / 86_400_000;
  return days >= 0 && days <= 41;
}

/** Same-origin reads avoid browser-to-database connectivity and session issues. */
export async function fetchTrainingAvailability(
  start: string,
  end: string,
  signal: AbortSignal,
  request: typeof fetch = fetch,
): Promise<TrainingSlot[]> {
  const response = await request(`/api/training/availability?${new URLSearchParams({ start, end })}`, {
    signal,
    cache: 'no-store',
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(result?.error || 'Consultation availability is temporarily unavailable. Please retry.');
  }
  if (!Array.isArray(result?.slots)) {
    throw new Error('The availability response was incomplete. Please retry.');
  }
  return result.slots;
}
