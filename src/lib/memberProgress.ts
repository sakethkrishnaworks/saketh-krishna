export interface CoachingMember {
  user_id: string;
  consultation_id: string;
  display_name: string;
  email: string;
  program_title: string;
  starts_on: string;
  status: 'active' | 'paused';
  created_at: string;
}
export interface WeightEntry { id: string; logged_on: string; weight_kg: number; }
export interface ProgressPhoto { id: string; month: string; created_at: string; }
export interface MemberDashboardData {
  member: CoachingMember | null;
  weights: WeightEntry[];
  photos: ProgressPhoto[];
  today: string;
}
export const MAX_PROGRESS_PHOTO_BYTES = 5 * 1024 * 1024;
export const PROGRESS_BUCKET = 'member-progress';

export function memberToday(now = new Date()): string {
  return new Date(now.getTime() + 330 * 60000).toISOString().slice(0, 10);
}
export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
export function validateWeight(date: unknown, weight: unknown, startsOn: string, today = memberToday()): string | null {
  if (!isCalendarDate(date) || date < startsOn || date > today) return 'Choose a date between your program start and today.';
  if (typeof weight !== 'number' || !Number.isFinite(weight) || weight < 20 || weight > 500 || Math.abs(weight * 100 - Math.round(weight * 100)) > 1e-6) {
    return 'Enter a weight between 20 and 500 kg, with up to two decimal places.';
  }
  return null;
}
export function canLogProgress(member: CoachingMember, today = memberToday()): boolean {
  return member.status === 'active' && member.starts_on <= today;
}
export function photoMonth(today = memberToday()): string { return `${today.slice(0, 7)}-01`; }
