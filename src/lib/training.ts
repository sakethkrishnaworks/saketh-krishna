import {
  CoachId,
  TrainingBooking,
  TrainingBookingStatus,
  TrainingPackage,
  TrainingRefundStatus,
  TrainingSlot,
  TrainingSlotStatus,
} from '../types';

import { TRAINING_DEPOSIT } from './consultation';
export { TRAINING_DEPOSIT, TRAINING_DEPOSIT_PAISE, LEGACY_TRAINING_DEPOSIT, CONSULTATION_POLICY } from './consultation';

/** Kept for older callers; the calendar now books any published month. */
export const TRAINING_WINDOW_DAYS = 14;

/** How far ahead the public calendar and the server accept bookings. */
export const TRAINING_BOOKING_HORIZON_DAYS = 180;

/** Times an admin can publish for any day. */
export const TRAINING_TIMES = ['09:00', '11:30', '14:00', '16:30'];

/** Each coach publishes and owns a separate calendar. */
export const COACH_IDS: readonly CoachId[] = ['akash', 'saketh'] as const;

export const COACH_NAMES: Record<CoachId, string> = {
  akash: 'Akash',
  saketh: 'Saketh Krishna',
};

export function isCoachId(value: unknown): value is CoachId {
  return value === 'akash' || value === 'saketh';
}

/** Existing rows belong to Akash until the coach column is backfilled. */
export function normalizeCoachId(value: unknown, fallback: CoachId = 'akash'): CoachId {
  return isCoachId(value) ? value : fallback;
}

/**
 * The bundled discovery call used when a client books Saketh directly from his
 * calendar. Akash's programmes live in `training_packages`.
 */
export const SAKETH_CONSULTATION_ID = 'saketh-consultation';

export const SAKETH_CONSULTATION_PACKAGE: TrainingPackage = {
  id: SAKETH_CONSULTATION_ID,
  title: 'Saketh consultation',
  tagline: 'Nutrition, food and kitchen strategy.',
  duration: '30 min',
  sessions: '1:1 video call',
  format: 'Online · Google Meet / Zoom',
  description:
    'A focused discovery call with Saketh to review your current eating, kitchen routine and goals before choosing a diet plan, coaching tier or food project.',
  features: [
    'Review your current meals and routine',
    'Identify the highest-impact food changes',
    'Choose the right nutrition support',
    'Consultation fee credited to your first membership',
  ],
  coachId: 'saketh',
};

/** Resolve the package a coach calendar is allowed to book. */
export function getBundledBookingPackage(
  packageId: string,
  coachId: CoachId
): Pick<TrainingPackage, 'id' | 'title'> | undefined {
  if (coachId === 'saketh') {
    return packageId === SAKETH_CONSULTATION_ID
      ? { id: SAKETH_CONSULTATION_PACKAGE.id, title: SAKETH_CONSULTATION_PACKAGE.title }
      : undefined;
  }
  const trainingPackage = getTrainingPackage(packageId);
  return trainingPackage
    ? { id: trainingPackage.id, title: trainingPackage.title }
    : undefined;
}

export const TRAINING_PACKAGES: TrainingPackage[] = [
  {
    id: 'foundation',
    title: 'Foundation',
    tagline: 'Build the base.',
    duration: '4 weeks',
    sessions: '2 sessions / week',
    format: '1:1 · online or in person',
    image: '/images/coaching/athlete-portrait.jpg',
    description:
      'A four-week reset for anyone starting again or returning after a break. We fix technique, set a realistic weekly rhythm, and build the strength habit before adding intensity.',
    features: [
      'Movement, posture and lifestyle audit',
      'Two coached sessions every week',
      'Progressive strength plan for your equipment',
      'Nutrition targets matched to training load',
      'Weekly check-in and plan adjustment',
    ],
  },
  {
    id: 'performance',
    title: 'Performance',
    tagline: 'Get measurably stronger.',
    duration: '8 weeks',
    sessions: '3 sessions / week',
    format: '1:1 · online or in person',
    image: '/images/coaching/competition.jpg',
    description:
      'Eight weeks of periodised training and chef-built nutrition for visible recomposition. Built for people who can commit three sessions a week and want the numbers to move.',
    features: [
      'Everything in Foundation',
      'Three coached sessions every week',
      'Periodised strength and conditioning',
      'Macro plan built around real Indian meals',
      'Bi-weekly body composition review',
      'Travel and eating-out strategies',
    ],
    badge: 'Most popular',
    popular: true,
  },
  {
    id: 'elite',
    title: 'Elite 1:1',
    tagline: 'Leave nothing to chance.',
    duration: '12 weeks',
    sessions: '4 sessions / week',
    format: '1:1 · private',
    image: '/images/coaching/stage-pose.jpg',
    description:
      'The full twelve-week transformation: private training, a bespoke nutrition protocol, recovery management, and direct access between sessions. Limited to a small number of clients.',
    features: [
      'Everything in Performance',
      'Four private sessions every week',
      'Custom nutrition and recovery protocol',
      'Direct WhatsApp access to your coaches',
      'Travel, event and festival programming',
      'Priority scheduling for the full quarter',
    ],
    badge: 'Application only',
  },
];

export function getTrainingPackage(id: string): TrainingPackage | undefined {
  return TRAINING_PACKAGES.find((entry) => entry.id === id);
}

export function getTrainingPackageTitle(id: string): string {
  return getTrainingPackage(id)?.title ?? 'Training consultation';
}

export function normalizeTrainingPackage(row: any): TrainingPackage {
  const features = Array.isArray(row?.features)
    ? row.features.map((feature: unknown) => String(feature)).filter(Boolean)
    : [];
  return {
    id: String(row?.id ?? ''),
    title: String(row?.title ?? 'Training package'),
    tagline: String(row?.tagline ?? ''),
    duration: String(row?.duration ?? ''),
    sessions: String(row?.sessions ?? ''),
    format: String(row?.format ?? ''),
    description: String(row?.description ?? ''),
    features,
    badge: row?.badge ? String(row.badge) : undefined,
    popular: Boolean(row?.popular ?? false),
    image: row?.image ? String(row.image) : undefined,
    sortOrder: row?.sort_order ?? row?.sortOrder ?? 0,
    coachId: normalizeCoachId(row?.coach_id ?? row?.coachId, 'akash'),
  };
}

/** Local (not UTC) YYYY-MM-DD so date selection never shifts a day. */
export function toLocalDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** The studio runs on IST; slot cut-offs must not depend on the viewer's clock. */
export const TRAINING_TIME_ZONE_OFFSET_MINUTES = 330;

/** YYYY-MM-DD in the business timezone (IST). */
export function toTrainingDateString(date: Date = new Date()): string {
  return new Date(date.getTime() + TRAINING_TIME_ZONE_OFFSET_MINUTES * 60_000)
    .toISOString()
    .slice(0, 10);
}

/** Epoch milliseconds for a YYYY-MM-DD + HH:MM slot, interpreted as IST. */
export function trainingSlotTime(date: string, time: string): number {
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  return (
    Date.UTC(year, month - 1, day, hour, minute) -
    TRAINING_TIME_ZONE_OFFSET_MINUTES * 60_000
  );
}

/** True once the slot's start time has passed in IST. */
export function isTrainingSlotPast(date: string, time: string, now: Date = new Date()): boolean {
  return trainingSlotTime(date, time) <= now.getTime();
}

/** True when the date is before today in IST. */
export function isTrainingDatePast(date: string, now: Date = new Date()): boolean {
  return date < toTrainingDateString(now);
}

export interface TrainingDay {
  date: string;
  weekday: string;
  day: string;
  month: string;
  isWeekend: boolean;
}

export interface TrainingCalendarDay extends TrainingDay {
  inMonth: boolean;
  isToday: boolean;
  isPast: boolean;
}

/** The next 14 days, starting tomorrow. Kept for backward compatibility. */
export function trainingWindowDates(): TrainingDay[] {
  const days: TrainingDay[] = [];
  const base = new Date();
  base.setHours(12, 0, 0, 0);

  for (let offset = 1; offset <= TRAINING_WINDOW_DAYS; offset += 1) {
    const candidate = new Date(base);
    candidate.setDate(base.getDate() + offset);
    const weekday = candidate.getDay();
    days.push({
      date: toLocalDateString(candidate),
      weekday: candidate.toLocaleDateString('en-US', { weekday: 'short' }),
      day: String(candidate.getDate()),
      month: candidate.toLocaleDateString('en-US', { month: 'short' }),
      isWeekend: weekday === 0 || weekday === 6,
    });
  }

  return days;
}

/** First day of the local month, at noon so DST cannot shift the date. */
export function monthStart(value: Date = new Date()): Date {
  return new Date(value.getFullYear(), value.getMonth(), 1, 12, 0, 0, 0);
}

export function shiftMonth(value: Date, delta: number): Date {
  return new Date(value.getFullYear(), value.getMonth() + delta, 1, 12, 0, 0, 0);
}

export function monthLabel(value: Date): string {
  return value.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

/** A stable 6 × 7 Sunday-first month grid, including adjacent-month days. */
export function monthGridDates(month: Date): TrainingCalendarDay[] {
  const first = monthStart(month);
  const gridStart = new Date(first);
  gridStart.setDate(first.getDate() - first.getDay());

  const todayKey = toLocalDateString(new Date());
  const days: TrainingCalendarDay[] = [];

  for (let offset = 0; offset < 42; offset += 1) {
    const candidate = new Date(gridStart);
    candidate.setDate(gridStart.getDate() + offset);
    const date = toLocalDateString(candidate);
    const weekday = candidate.getDay();
    days.push({
      date,
      weekday: candidate.toLocaleDateString('en-US', { weekday: 'short' }),
      day: String(candidate.getDate()),
      month: candidate.toLocaleDateString('en-US', { month: 'short' }),
      isWeekend: weekday === 0 || weekday === 6,
      inMonth: candidate.getMonth() === first.getMonth(),
      isToday: date === todayKey,
      isPast: date < todayKey,
    });
  }

  return days;
}

/** Date bounds for the visible six-week grid. */
export function monthGridRange(month: Date): { start: string; end: string } {
  const days = monthGridDates(month);
  return { start: days[0].date, end: days[days.length - 1].date };
}

/** True when the month sits inside the public booking horizon. */
export function isMonthWithinHorizon(month: Date, from = new Date()): boolean {
  const first = monthStart(month).getTime();
  const min = monthStart(from).getTime();
  const max = monthStart(from);
  max.setMonth(max.getMonth() + Math.ceil(TRAINING_BOOKING_HORIZON_DAYS / 30));
  return first >= min && first <= max.getTime();
}

export function formatTrainingDate(date: string, style: 'short' | 'long' = 'long'): string {
  const [year, month, day] = date.split('-').map(Number);
  if (!year || !month || !day) return date;
  const parsed = new Date(year, month - 1, day);
  return parsed.toLocaleDateString('en-US', {
    weekday: style === 'long' ? 'short' : undefined,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatTrainingTime(time: string): string {
  const [hoursRaw, minutesRaw] = time.split(':');
  const hours = Number(hoursRaw);
  const minutes = Number(minutesRaw);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return time;
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours % 12 === 0 ? 12 : hours % 12;
  return `${displayHours}:${String(minutes).padStart(2, '0')} ${suffix}`;
}

export function makeTrainingSlotId(
  date: string,
  time: string,
  coachId: CoachId = 'akash'
): string {
  const base = `${date}_${time.replace(/[^0-9]/g, '')}`;
  // Existing Akash rows already use the compact id. Saketh gets a prefix so
  // the two coaches can publish the same date and time independently.
  return coachId === 'akash' ? base : `${coachId}_${base}`;
}

export function isValidTrainingPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

/** A deliberately simple check shared by the form and the server route. */
export function isValidEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

const SLOT_STATUSES = new Set<TrainingSlotStatus>(['open', 'held', 'booked', 'closed']);
const BOOKING_STATUSES = new Set<TrainingBookingStatus>([
  'pending_payment',
  'confirmed',
  'attended',
  'no_show',
  'cancelled',
]);
const REFUND_STATUSES = new Set<TrainingRefundStatus>(['not_due', 'due', 'refunded', 'forfeited']);

export function normalizeTrainingSlot(row: any): TrainingSlot {
  const status = SLOT_STATUSES.has(row?.status) ? (row.status as TrainingSlotStatus) : 'closed';
  const date = String(row?.slot_date ?? row?.date ?? '');
  const time = String(row?.slot_time ?? row?.time ?? '');
  const id = String(row?.id ?? '');
  const inferredCoach = id.startsWith('saketh_') ? 'saketh' : 'akash';
  const coachId = normalizeCoachId(row?.coach_id ?? row?.coachId, inferredCoach);
  return {
    id: id || makeTrainingSlotId(date, time, coachId),
    date,
    time,
    status,
    holdExpiresAt: row?.hold_expires_at ?? row?.holdExpiresAt ?? null,
    coachId,
  };
}

export function normalizeTrainingBooking(row: any): TrainingBooking {
  const status = BOOKING_STATUSES.has(row?.status) ? (row.status as TrainingBookingStatus) : 'pending_payment';
  const refundStatus = REFUND_STATUSES.has(row?.refund_status ?? row?.refundStatus)
    ? ((row?.refund_status ?? row?.refundStatus) as TrainingRefundStatus)
    : 'not_due';
  const packageId = String(row?.package_id ?? row?.packageId ?? '');
  // Bookings created before the coach column existed can still be attributed
  // correctly from Saketh's bundled consultation package.
  const inferredCoach: CoachId = packageId === SAKETH_CONSULTATION_ID ? 'saketh' : 'akash';

  return {
    id: String(row?.id ?? ''),
    userId: row?.user_id ?? row?.userId ?? null,
    coachId: normalizeCoachId(row?.coach_id ?? row?.coachId, inferredCoach),
    packageId,
    packageTitle: String(row?.package_title ?? row?.packageTitle ?? 'Training consultation'),
    clientName: String(row?.client_name ?? row?.clientName ?? ''),
    phone: String(row?.phone ?? ''),
    clientEmail: row?.client_email ?? row?.clientEmail ?? null,
    date: String(row?.session_date ?? row?.date ?? ''),
    time: String(row?.session_time ?? row?.time ?? ''),
    depositAmount: Number(row?.deposit_amount ?? row?.depositAmount ?? TRAINING_DEPOSIT),
    currency: String(row?.currency ?? 'INR'),
    razorpayOrderId: row?.razorpay_order_id ?? row?.razorpayOrderId ?? null,
    razorpayPaymentId: row?.razorpay_payment_id ?? row?.razorpayPaymentId ?? null,
    status,
    adminSeen: Boolean(row?.admin_seen ?? row?.adminSeen ?? false),
    refundStatus,
    refundId: row?.refund_id ?? row?.refundId ?? null,
    meetingLink: row?.meeting_link ?? row?.meetingLink ?? null,
    meetingSentAt: row?.meeting_sent_at ?? row?.meetingSentAt ?? null,
    createdAt: row?.created_at ?? row?.createdAt,
  };
}

/* ------------------------------------------------------------------ */
/* Offline demo store                                                   */
/* ------------------------------------------------------------------ */

/**
 * The app is designed to run on Supabase. When that backend is unreachable the
 * rest of the site falls back to sample catalog data, so the Training flow does
 * the same: availability and bookings are kept in localStorage and the deposit
 * is explicitly simulated. Real payments are only ever taken in live mode.
 */
export const TRAINING_UPDATED_EVENT = 'saketh-training-updated';
const DEMO_SLOTS_KEY = 'saketh_training_slots_v2';
const DEMO_BOOKINGS_KEY = 'saketh_training_bookings_v1';

interface DemoSlotStore {
  seeded: boolean;
  slots: TrainingSlot[];
}

function seedDemoSlots(): TrainingSlot[] {
  const slots: TrainingSlot[] = [];
  const base = new Date();
  base.setHours(12, 0, 0, 0);

  for (const coachId of COACH_IDS) {
    for (let offset = 1; offset <= TRAINING_BOOKING_HORIZON_DAYS; offset += 1) {
      const candidate = new Date(base);
      candidate.setDate(base.getDate() + offset);
      if (candidate.getDay() === 0 || candidate.getDay() === 6) continue;
      for (const time of ['09:00', '11:30', '16:30']) {
        const date = toLocalDateString(candidate);
        slots.push({
          id: makeTrainingSlotId(date, time, coachId),
          date,
          time,
          status: 'open',
          coachId,
        });
      }
    }
  }
  return slots;
}

export function emitTrainingUpdate(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(TRAINING_UPDATED_EVENT));
}

export function getDemoSlots(): TrainingSlot[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DEMO_SLOTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoSlotStore;
      if (parsed?.seeded && Array.isArray(parsed.slots)) {
        return parsed.slots.map(normalizeTrainingSlot);
      }
    }
  } catch {
    // Corrupt storage falls through to a fresh seed.
  }

  const slots = seedDemoSlots();
  saveDemoSlots(slots);
  return slots;
}

export function saveDemoSlots(slots: TrainingSlot[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DEMO_SLOTS_KEY, JSON.stringify({ seeded: true, slots }));
  } catch {
    // Storage can be unavailable in private mode; the UI still works in memory.
  }
  emitTrainingUpdate();
}

export function upsertDemoSlot(slot: TrainingSlot): TrainingSlot[] {
  const slots = getDemoSlots();
  const index = slots.findIndex((entry) => entry.id === slot.id);
  const next = index >= 0
    ? slots.map((entry) => (entry.id === slot.id ? slot : entry))
    : [...slots, slot];
  saveDemoSlots(next);
  return next;
}

export function getDemoBookings(): TrainingBooking[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DEMO_BOOKINGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(normalizeTrainingBooking) : [];
  } catch {
    return [];
  }
}

export function saveDemoBookings(bookings: TrainingBooking[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DEMO_BOOKINGS_KEY, JSON.stringify(bookings));
  } catch {
    // Ignore storage failures.
  }
  emitTrainingUpdate();
}

export function addDemoBooking(booking: TrainingBooking): void {
  const bookings = getDemoBookings();
  saveDemoBookings([booking, ...bookings.filter((entry) => entry.id !== booking.id)]);
}

export function updateDemoBooking(id: string, patch: Partial<TrainingBooking>): TrainingBooking[] {
  const next = getDemoBookings().map((booking) =>
    booking.id === id ? { ...booking, ...patch } : booking
  );
  saveDemoBookings(next);
  return next;
}

export function markDemoBookingsSeen(coachId?: CoachId): void {
  const bookings = getDemoBookings();
  const shouldMark = (booking: TrainingBooking) =>
    !booking.adminSeen && (!coachId || normalizeCoachId(booking.coachId) === coachId);
  if (!bookings.some(shouldMark)) return;
  saveDemoBookings(
    bookings.map((booking) =>
      shouldMark(booking) ? { ...booking, adminSeen: true } : booking
    )
  );
}

export function countUnseenDemoBookings(coachId?: CoachId): number {
  return getDemoBookings().filter(
    (booking) =>
      !booking.adminSeen &&
      booking.status === 'confirmed' &&
      (!coachId || normalizeCoachId(booking.coachId) === coachId)
  ).length;
}
