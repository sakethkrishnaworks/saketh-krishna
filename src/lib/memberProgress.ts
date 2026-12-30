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
export type MemberMood = 'motivated' | 'steady' | 'unmotivated';
export interface MemberCheckin {
  id: string;
  user_id: string;
  checkin_on: string;
  mood: MemberMood;
  note: string | null;
  quote: string;
  quote_source: 'curated' | 'ai';
  created_at: string;
}
export type MemberConsultationStatus = 'confirmed' | 'attended' | 'no_show' | 'cancelled';
export interface MemberConsultation {
  dietIntake?: boolean;
  coachId?: 'saketh' | 'akash';
  id: string;
  packageTitle: string;
  date: string;
  time: string;
  status: MemberConsultationStatus;
  depositAmount: number;
  refundStatus: string;
  meetingLink: string | null;
  meetingSentAt: string | null;
  createdAt: string | null;
}
export interface MemberDashboardData {
  member: CoachingMember | null;
  weights: WeightEntry[];
  photos: ProgressPhoto[];
  checkins: MemberCheckin[];
  checkinsReady: boolean;
  consultations: MemberConsultation[];
  today: string;
}
export interface MemberCheckinStatus {
  eligible: boolean;
  today: string;
  checkin: MemberCheckin | null;
}
export const MEMBER_MOODS: ReadonlyArray<{ id: MemberMood; label: string; hint: string }> = [
  { id: 'motivated', label: 'Motivated', hint: 'Ready to push' },
  { id: 'steady', label: 'Steady', hint: 'Keeping the routine' },
  { id: 'unmotivated', label: 'Unmotivated', hint: 'Running low' },
];
export const MEMBER_CHECKIN_MAX_NOTE = 280;
export const MEMBER_CHECKIN_EVENT = 'fitkaizen:member-checkin';
export const MEMBER_CHECKIN_SAVED_EVENT = 'fitkaizen:member-checkin-saved';
export const MAX_PROGRESS_PHOTO_BYTES = 5 * 1024 * 1024;
export const PROGRESS_BUCKET = 'member-progress';

export function isMemberMood(value: unknown): value is MemberMood {
  return value === 'motivated' || value === 'steady' || value === 'unmotivated';
}
export function moodLabel(mood: MemberMood): string {
  return MEMBER_MOODS.find((entry) => entry.id === mood)?.label ?? 'Steady';
}
/** Validates an optional free-text note and returns the cleaned value or an error. */
export function validateCheckinNote(value: unknown): { note: string | null; error?: string } {
  if (value === undefined || value === null) return { note: null };
  if (typeof value !== 'string') return { note: null, error: 'Your note must be text.' };
  const note = value.replace(/\s+/g, ' ').trim();
  if (!note) return { note: null };
  if (note.length > MEMBER_CHECKIN_MAX_NOTE) {
    return { note: null, error: `Keep your note under ${MEMBER_CHECKIN_MAX_NOTE} characters.` };
  }
  return { note };
}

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
