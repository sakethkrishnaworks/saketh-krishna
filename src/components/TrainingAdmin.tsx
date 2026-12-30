'use client';

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  CalendarDays,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock3,
  CreditCard,
  Download,
  Loader2,
  Mail,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  UserX,
  Video,
  X,
} from 'lucide-react';
import { CoachId, TrainingBooking, TrainingSlot } from '../types';
import {
  COACH_NAMES,
  TRAINING_BOOKING_HORIZON_DAYS,

  TRAINING_TIMES,
  TRAINING_UPDATED_EVENT,
  countUnseenDemoBookings,
  formatTrainingDate,
  formatTrainingTime,
  getDemoBookings,
  getDemoSlots,
  isTrainingSlotPast,
  isValidEmail,
  makeTrainingSlotId,
  markDemoBookingsSeen,
  monthGridDates,
  monthGridRange,
  monthLabel,
  monthStart,
  normalizeCoachId,
  normalizeTrainingBooking,
  normalizeTrainingSlot,
  saveDemoSlots,
  shiftMonth,
  toLocalDateString,
  toTrainingDateString,
  trainingSlotTime,
  updateDemoBooking,
  upsertDemoSlot,
} from '../lib/training';
import { supabase } from '../lib/supabase';
import { authedFetch } from '../lib/api';
import { useToast } from './ToastProvider';
import { LoadingLabel, SkeletonRows } from './Skeleton';
import TrainingCalendar from './TrainingCalendar';
import {BookingDietIntake} from './DietIntake';
import {BookingApplication} from './ApplicationsAdmin';

interface TrainingAdminProps {
  isDemo: boolean;
  onUnseenChange?: (count: number) => void;
}

type BookingFilter = 'all' | 'confirmed' | 'attended' | 'no_show' | 'pending';

const STANDARD_TIMES = ['09:00', '11:30', '16:30'];
const CUSTOM_INPUT_CLASS =
  'w-full border border-white/15 bg-[#080808] px-3.5 py-2.5 font-sans text-sm text-white [color-scheme:dark] placeholder:text-white/60 focus:border-white focus:outline-none';
const CUSTOM_LABEL_CLASS =
  'mb-1.5 block admin-caption font-semibold uppercase tracking-[0.07em] text-white/75';

const STATUS_LABELS: Record<TrainingBooking['status'], string> = {
  pending_payment: 'Awaiting payment',
  confirmed: 'Confirmed',
  attended: 'Attended',
  no_show: 'No-show',
  cancelled: 'Cancelled',
};

function statusClasses(status: TrainingBooking['status']): string {
  if (status === 'confirmed') return 'border-white bg-white text-[#080808]';
  if (status === 'attended') return 'border-emerald-400/50 bg-emerald-950/40 text-emerald-200';
  if (status === 'no_show') return 'border-rose-400/50 bg-rose-950/40 text-rose-200';
  if (status === 'cancelled') return 'border-white/30 text-white/85';
  if (status === 'pending_payment') return 'border-amber-400/50 bg-amber-950/40 text-amber-200';
  return 'border-dashed border-white/25 text-white/75';
}

/** PostgREST reports a missing column as 42703 or PGRST204. */
function missingCoachColumn(error: { code?: string; message?: string } | null): boolean {
  return Boolean(
    error &&
      (error.code === '42703' ||
        error.code === 'PGRST204' ||
        /coach_id/i.test(error.message ?? ''))
  );
}

function slotTone(status: TrainingSlot['status'], past: boolean): string {
  if (past) return 'cursor-not-allowed border-white/20 text-white/65 line-through';
  if (status === 'open') return 'border-white/45 bg-white/[0.07] text-white';
  if (status === 'booked') return 'cursor-not-allowed border-white bg-white text-[#080808]';
  if (status === 'held') return 'cursor-not-allowed border-dashed border-white/30 text-white/75';
  return 'border-white/10 text-white/75 hover:border-white/30 hover:text-white/70';
}

function SlotStateIcon({ status, saving }: { status: TrainingSlot['status']; saving: boolean }) {
  if (saving) return <Loader2 className="h-2 w-2 animate-spin" />;
  if (status === 'open') return <Check className="h-2 w-2" />;
  if (status === 'booked') return <CreditCard className="h-2 w-2" />;
  if (status === 'held') return <Clock3 className="h-2 w-2" />;
  return <Ban className="h-2 w-2" />;
}

import { useSiteContent } from './SiteContentProvider';

export default function TrainingAdmin({ isDemo, onUnseenChange }: TrainingAdminProps) {
  const { content } = useSiteContent();
  const { toast, confirm } = useToast();
  const [visibleMonth, setVisibleMonth] = useState(() => monthStart(new Date()));
  const calendarDays = useMemo(() => monthGridDates(visibleMonth), [visibleMonth]);
  const firstMonth = useMemo(() => monthStart(new Date()), []);
  const lastMonth = useMemo(() => shiftMonth(firstMonth, 12), [firstMonth]);
  const [slots, setSlots] = useState<TrainingSlot[]>([]);
  const [bookings, setBookings] = useState<TrainingBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingSlot, setSavingSlot] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [customDate, setCustomDate] = useState(() => toTrainingDateString());
  const [customTime, setCustomTime] = useState('');
  const [addingCustom, setAddingCustom] = useState(false);
  const customMaxDate = useMemo(
    () => toTrainingDateString(new Date(Date.now() + TRAINING_BOOKING_HORIZON_DAYS * 86_400_000)),
    []
  );
  const [filter, setFilter] = useState<BookingFilter>('all');
  const [query, setQuery] = useState('');
  const [timeFilter, setTimeFilter] = useState<'all' | 'upcoming' | 'past'>('all');
  const [actionId, setActionId] = useState<string | null>(null);
  const [meetingFor, setMeetingFor] = useState<string | null>(null);
  const [meetingLink, setMeetingLink] = useState('');
  const [meetingEmail, setMeetingEmail] = useState('');
  const [sendingMeeting, setSendingMeeting] = useState(false);
  const [newIds, setNewIds] = useState<Set<string>>(new Set());
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const knownBookingIds = useRef<Set<string>>(new Set());
  const firstLoad = useRef(true);
  const [coach, setCoach] = useState<CoachId>('saketh');

  const coachBookings = useMemo(
    () => bookings.filter((booking) => normalizeCoachId(booking.coachId) === coach),
    [bookings, coach]
  );
  const coachSlots = useMemo(
    () => slots.filter((slot) => normalizeCoachId(slot.coachId) === coach),
    [slots, coach]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (isDemo) {
        const demoBookings = getDemoBookings();
        const demoSlots = getDemoSlots();
        setBookings(demoBookings);
        setSlots(demoSlots);
        const unseen = demoBookings.filter(
          (booking) => !booking.adminSeen && booking.status === 'confirmed'
        );
        if (unseen.length) {
          setNewIds((prev) => new Set([...prev, ...unseen.map((booking) => booking.id)]));
          onUnseenChange?.(unseen.length);
          markDemoBookingsSeen();
          setBookings((prev) =>
            prev.map((booking) =>
              unseen.some((entry) => entry.id === booking.id)
                ? { ...booking, adminSeen: true }
                : booking
            )
          );
          onUnseenChange?.(0);
        }

        if (!firstLoad.current) {
          const fresh = demoBookings.filter(
            (booking) => !knownBookingIds.current.has(booking.id) && booking.status === 'confirmed'
          );
          if (fresh.length) {
            toast(
              `New training booking — ${fresh[0].clientName}, ${formatTrainingDate(fresh[0].date)} at ${formatTrainingTime(fresh[0].time)}.`,
              'success'
            );
          }
        }
        knownBookingIds.current = new Set(demoBookings.map((booking) => booking.id));
      } else {
        const range = monthGridRange(visibleMonth);
        const [slotsResult, bookingsResult] = await Promise.all([
          supabase
            .from('training_slots')
            .select('*')
            .gte('slot_date', range.start)
            .lte('slot_date', range.end)
            .order('slot_date', { ascending: true })
            .order('slot_time', { ascending: true }),
          supabase
            .from('training_bookings')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(200),
        ]);

        if (slotsResult.error) throw slotsResult.error;
        if (bookingsResult.error) throw bookingsResult.error;

        const nextSlots = (slotsResult.data ?? []).map(normalizeTrainingSlot);
        const nextBookings = (bookingsResult.data ?? []).map(normalizeTrainingBooking);
        setSlots(nextSlots);
        setBookings(nextBookings);

        const unseen = nextBookings.filter(
          (booking) => !booking.adminSeen && booking.status === 'confirmed'
        );
        if (unseen.length) {
          setNewIds((prev) => new Set([...prev, ...unseen.map((booking) => booking.id)]));
          onUnseenChange?.(unseen.length);
          const { error: seenError } = await supabase
            .from('training_bookings')
            .update({ admin_seen: true })
            .in('id', unseen.map((booking) => booking.id));
          if (seenError) console.error('Could not mark training bookings as seen:', seenError);
          setBookings((prev) =>
            prev.map((booking) =>
              unseen.some((entry) => entry.id === booking.id)
                ? { ...booking, adminSeen: true }
                : booking
            )
          );
          onUnseenChange?.(0);
        }

        if (!firstLoad.current) {
          const fresh = nextBookings.filter(
            (booking) => !knownBookingIds.current.has(booking.id) && booking.status === 'confirmed'
          );
          if (fresh.length) {
            toast(
              `New training booking — ${fresh[0].clientName}, ${formatTrainingDate(fresh[0].date)} at ${formatTrainingTime(fresh[0].time)}.`,
              'success'
            );
          }
        }
        knownBookingIds.current = new Set(nextBookings.map((booking) => booking.id));
      }
      setLastUpdated(new Date());
    } catch (err) {
      console.error('Training admin data failed to load:', err);
      toast('Training data could not be loaded.', 'error');
    } finally {
      firstLoad.current = false;
      setLoading(false);
    }
  }, [isDemo, onUnseenChange, toast, visibleMonth]);

  useEffect(() => {
    void loadData();

    if (isDemo) {
      const reload = () => void loadData();
      window.addEventListener(TRAINING_UPDATED_EVENT, reload);
      window.addEventListener('storage', reload);
      return () => {
        window.removeEventListener(TRAINING_UPDATED_EVENT, reload);
        window.removeEventListener('storage', reload);
      };
    }

    const channel = supabase
      .channel('training-admin-bookings')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'training_bookings' },
        () => void loadData()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [isDemo, loadData]);

  // Nav badge count can be requested before this panel is opened.
  useEffect(() => {
    if (!isDemo) return;
    onUnseenChange?.(countUnseenDemoBookings());
  }, [isDemo, onUnseenChange]);

  const slotFor = (date: string, time: string): TrainingSlot | undefined =>
    coachSlots.find((slot) => slot.date === date && slot.time === time);

  const openSlotCount = coachSlots.filter(
    (slot) => slot.status === 'open' && !isTrainingSlotPast(slot.date, slot.time)
  ).length;

  const persistSlot = async (slot: TrainingSlot): Promise<boolean> => {
    if (slot.status === 'booked' || slot.status === 'held') return false;
    setSavingSlot(slot.id);
    try {
      if (isDemo) {
        const next = upsertDemoSlot(slot);
        setSlots(next);
      } else {
        const row: Record<string, unknown> = {
          id: slot.id,
          slot_date: slot.date,
          slot_time: slot.time,
          status: slot.status,
          hold_expires_at: null,
          coach_id: slot.coachId ?? coach,
        };
        let { error } = await supabase
          .from('training_slots')
          .upsert(row, { onConflict: 'id' });
        if (missingCoachColumn(error)) {
          console.warn(
            'training_slots.coach_id is missing; run scripts/training-coach-migration.sql.'
          );
          delete row.coach_id;
          ({ error } = await supabase
            .from('training_slots')
            .upsert(row, { onConflict: 'id' }));
        }
        if (error) throw error;
        setSlots((current) => {
          const index = current.findIndex((entry) => entry.id === slot.id);
          return index >= 0
            ? current.map((entry) => (entry.id === slot.id ? slot : entry))
            : [...current, slot];
        });
      }
      return true;
    } catch (err) {
      console.error('Training slot save failed:', err);
      toast('Could not update this slot.', 'error');
      return false;
    } finally {
      setSavingSlot(null);
    }
  };

  const toggleSlot = (date: string, time: string) => {
    const existing = slotFor(date, time);
    if (existing && (existing.status === 'booked' || existing.status === 'held')) return;
    const nextStatus = existing?.status === 'open' ? 'closed' : 'open';
    void persistSlot({
      id: makeTrainingSlotId(date, time, coach),
      date,
      time,
      status: nextStatus,
      coachId: coach,
    });
  };

  const extraSlotsFor = (date: string): TrainingSlot[] =>
    coachSlots
      .filter((slot) => slot.date === date && !TRAINING_TIMES.includes(slot.time))
      .sort((a, b) => a.time.localeCompare(b.time));

  const removeSlot = async (slot: TrainingSlot) => {
    if (slot.status === 'booked' || slot.status === 'held') return;
    if (slot.status === 'open') {
      const ok = await confirm(
        `Remove the open ${formatTrainingTime(slot.time)} slot on ${formatTrainingDate(slot.date)}?`
      );
      if (!ok) return;
    }
    setSavingSlot(slot.id);
    try {
      if (isDemo) {
        const next = getDemoSlots().filter((entry) => entry.id !== slot.id);
        saveDemoSlots(next);
        setSlots(next);
      } else {
        const { error } = await supabase.from('training_slots').delete().eq('id', slot.id);
        if (error) throw error;
        setSlots((current) => current.filter((entry) => entry.id !== slot.id));
      }
      toast(
        `${formatTrainingTime(slot.time)} removed from ${formatTrainingDate(slot.date)}.`,
        'success'
      );
    } catch (err) {
      console.error('Training slot removal failed:', err);
      toast('Could not remove this slot.', 'error');
    } finally {
      setSavingSlot(null);
    }
  };

  const openCustomFor = (date: string) => {
    setCustomDate(date);
    setCustomOpen(true);
    if (typeof window !== 'undefined') {
      window.requestAnimationFrame(() => {
        document.getElementById('custom-slot-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }
  };

  const addCustomSlot = async (event: FormEvent) => {
    event.preventDefault();
    if (addingCustom) return;
    const time = customTime.slice(0, 5);
    const today = toTrainingDateString();

    if (!customDate || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
      toast('Choose a valid date and start time.', 'warning');
      return;
    }
    if (customDate < today) {
      toast('Choose today or a future date.', 'warning');
      return;
    }
    if (customDate > customMaxDate) {
      toast(`Choose a date within the next ${TRAINING_BOOKING_HORIZON_DAYS} days.`, 'warning');
      return;
    }
    if (trainingSlotTime(customDate, time) <= Date.now()) {
      toast('Choose a time later today or a future date.', 'warning');
      return;
    }
    if (TRAINING_TIMES.includes(time)) {
      setVisibleMonth(monthStart(new Date(`${customDate}T12:00:00`)));
      setCustomOpen(false);
      toast(
        `${formatTrainingTime(time)} is already a standard slot. Tap it on the calendar to open it.`,
        'info'
      );
      return;
    }

    const id = makeTrainingSlotId(customDate, time, coach);
    const existing = slots.find((slot) => slot.id === id);
    if (existing?.status === 'booked' || existing?.status === 'held') {
      toast('That time is already booked or on hold. Choose another time.', 'error');
      return;
    }
    if (existing?.status === 'open') {
      setVisibleMonth(monthStart(new Date(`${customDate}T12:00:00`)));
      setCustomOpen(false);
      toast(`${formatTrainingTime(time)} is already open on ${formatTrainingDate(customDate)}.`, 'info');
      return;
    }

    setAddingCustom(true);
    const saved = await persistSlot({
      id,
      date: customDate,
      time,
      status: 'open',
      coachId: coach,
    });
    setAddingCustom(false);

    if (saved) {
      setVisibleMonth(monthStart(new Date(`${customDate}T12:00:00`)));
      setCustomTime('');
      setCustomOpen(false);
      toast(`${formatTrainingTime(time)} opened on ${formatTrainingDate(customDate)}.`, 'success');
    }
  };

  const publishStandard = async () => {
    const ok = await confirm(
      `Open the standard weekday slots (09:00, 11:30, 16:30) for ${monthLabel(
        visibleMonth
      )}? Past days, booked and held slots are left untouched.`
    );
    if (!ok) return;
    setPublishing(true);
    try {
      const nextSlots = new Map(slots.map((slot) => [slot.id, slot]));
      for (const day of calendarDays) {
        if (!day.inMonth || day.isWeekend || day.isPast) continue;
        for (const time of STANDARD_TIMES) {
          const id = makeTrainingSlotId(day.date, time, coach);
          const existing = nextSlots.get(id);
          if (existing && (existing.status === 'booked' || existing.status === 'held')) continue;
          nextSlots.set(id, {
            id,
            date: day.date,
            time,
            status: 'open',
            coachId: coach,
          });
        }
      }
      const merged = [...nextSlots.values()];

      if (isDemo) {
        saveDemoSlots(merged);
        setSlots(merged);
      } else {
        const rows: Array<Record<string, unknown>> = merged.map((slot) => ({
          id: slot.id,
          slot_date: slot.date,
          slot_time: slot.time,
          status: slot.status,
          hold_expires_at: null,
          coach_id: normalizeCoachId(slot.coachId, coach),
        }));
        let { error } = await supabase
          .from('training_slots')
          .upsert(rows, { onConflict: 'id' });
        if (missingCoachColumn(error)) {
          console.warn(
            'training_slots.coach_id is missing; run scripts/training-coach-migration.sql.'
          );
          for (const row of rows) delete row.coach_id;
          ({ error } = await supabase
            .from('training_slots')
            .upsert(rows, { onConflict: 'id' }));
        }
        if (error) throw error;
        setSlots(merged);
      }
      toast(`Standard availability published for ${monthLabel(visibleMonth)}.`, 'success');
    } catch (err) {
      console.error('Publishing training availability failed:', err);
      toast('Could not publish availability.', 'error');
    } finally {
      setPublishing(false);
    }
  };

  const handleRefund = async (booking: TrainingBooking) => {
    const ok = await confirm(
      booking.refundStatus === 'due'
        ? `Mark ${booking.clientName} as attended and refund the legacy ₹${booking.depositAmount} deposit? This issues a real Razorpay refund in live mode.`
        : `Mark ${booking.clientName} as attended? The ₹${booking.depositAmount} fee remains available as credit toward their first membership.`
    );
    if (!ok) return;
    setActionId(booking.id);
    try {
      if (isDemo) {
        updateDemoBooking(booking.id, {
          status: 'attended',
          refundStatus: booking.refundStatus === 'due' ? 'refunded' : 'not_due',
          refundId: booking.refundStatus === 'due' ? 'demo_refund' : null,
          adminSeen: true,
        });
        setBookings(getDemoBookings());
        toast('Demo booking marked attended.', 'success');
      } else {
        const response = await authedFetch('/api/training/refund', {
          method: 'POST',
          body: JSON.stringify({ bookingId: booking.id }),
        });
        const result = await response.json();
        if (result.refunded || result.attended) {
          toast(
            result.error || (result.refunded ? `₹${booking.depositAmount} refunded to ${booking.clientName}.` : 'Consultation marked attended; apply membership credit at enrolment.'),
            result.error ? 'warning' : 'success'
          );
          await loadData();
        } else if (!response.ok) {
          throw new Error(result.error || 'Refund could not be processed.');
        }
      }
    } catch (err) {
      console.error('Training deposit refund failed:', err);
      toast(err instanceof Error ? err.message : 'Refund could not be processed.', 'error');
    } finally {
      setActionId(null);
    }
  };

  const handleNoShow = async (booking: TrainingBooking) => {
    const ok = await confirm(
      `Mark ${booking.clientName} as a no-show? The ₹${booking.depositAmount} deposit is forfeited and cannot be refunded.`
    );
    if (!ok) return;
    setActionId(booking.id);
    try {
      if (isDemo) {
        updateDemoBooking(booking.id, {
          status: 'no_show',
          refundStatus: 'forfeited',
          adminSeen: true,
        });
        setBookings(getDemoBookings());
      } else {
        const { error } = await supabase
          .from('training_bookings')
          .update({ status: 'no_show', refund_status: 'forfeited', admin_seen: true })
          .eq('id', booking.id);
        if (error) throw error;
        await loadData();
      }
      toast('Marked as a no-show. Deposit forfeited.', 'success');
    } catch (err) {
      console.error('Training no-show update failed:', err);
      toast('Could not update this booking.', 'error');
    } finally {
      setActionId(null);
    }
  };

  const openMeetingForm = (booking: TrainingBooking) => {
    setMeetingFor(booking.id);
    setMeetingLink(booking.meetingLink ?? '');
    setMeetingEmail(booking.clientEmail ?? '');
  };

  const handleSendMeeting = async (event: FormEvent, booking: TrainingBooking) => {
    event.preventDefault();
    if (sendingMeeting) return;
    const link = meetingLink.trim();
    const email = meetingEmail.trim().toLowerCase();

    if (!/^https:\/\/\S+$/i.test(link)) {
      toast('Enter a valid https:// Zoom or Google Meet link.', 'warning');
      return;
    }
    if (email && !isValidEmail(email)) {
      toast('Enter a valid client email address.', 'warning');
      return;
    }

    setSendingMeeting(true);
    try {
      if (isDemo) {
        updateDemoBooking(booking.id, {
          meetingLink: link,
          clientEmail: email || booking.clientEmail,
          meetingSentAt: new Date().toISOString(),
        });
        setBookings(getDemoBookings());
        toast('Demo meeting link saved to this booking.', 'success');
      } else {
        const response = await authedFetch('/api/admin/training/meeting', {
          method: 'POST',
          body: JSON.stringify({ bookingId: booking.id, meetingLink: link, clientEmail: email }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not send the meeting link.');
        toast(
          result.message || 'Meeting link saved.',
          result.emailed ? 'success' : 'warning'
        );
        await loadData();
      }
      setMeetingFor(null);
    } catch (err) {
      console.error('Sending the consultation meeting link failed:', err);
      toast(err instanceof Error ? err.message : 'Could not send the meeting link.', 'error');
    } finally {
      setSendingMeeting(false);
    }
  };

  const handleRelease = async (booking: TrainingBooking) => {
    const ok = await confirm(
      `Release the held slot for ${booking.clientName}? They have not paid the deposit.`
    );
    if (!ok) return;
    setActionId(booking.id);
    try {
      if (isDemo) {
        updateDemoBooking(booking.id, { status: 'cancelled' });
        const slot = slots.find(
          (entry) =>
            entry.date === booking.date &&
            entry.time === booking.time &&
            normalizeCoachId(entry.coachId) === normalizeCoachId(booking.coachId)
        );
        if (slot) upsertDemoSlot({ ...slot, status: 'open' });
        setBookings(getDemoBookings());
        setSlots(getDemoSlots());
      } else {
        const response = await authedFetch('/api/training/release', {
          method: 'POST',
          body: JSON.stringify({ bookingId: booking.id }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not release the slot.');
        await loadData();
      }
      toast('Pending booking released.', 'success');
    } catch (err) {
      console.error('Releasing training booking failed:', err);
      toast('Could not release this booking.', 'error');
    } finally {
      setActionId(null);
    }
  };

  const filteredBookings = useMemo(() => {
    const today = toLocalDateString(new Date());
    const search = query.trim().toLowerCase();
    return coachBookings.filter((booking) => {
      if (filter !== 'all') {
        if (filter === 'pending') {
          if (booking.status !== 'pending_payment') return false;
        } else if (booking.status !== filter) {
          return false;
        }
      }
      if (timeFilter === 'upcoming' && booking.date < today) return false;
      if (timeFilter === 'past' && booking.date >= today) return false;
      if (!search) return true;
      return [
        booking.clientName,
        booking.phone,
        booking.clientEmail ?? '',
        booking.packageTitle,
        booking.id,
        booking.razorpayPaymentId,
        booking.razorpayOrderId,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(search));
    });
  }, [coachBookings, filter, query, timeFilter]);

  const summary = useMemo(() => {
    const confirmed = coachBookings.filter((booking) => booking.status === 'confirmed').length;
    const pending = coachBookings.filter((booking) => booking.status === 'pending_payment').length;
    const attended = coachBookings.filter((booking) => booking.status === 'attended').length;
    const noShow = coachBookings.filter((booking) => booking.status === 'no_show').length;
    const held = coachBookings
      .filter((booking) => booking.status === 'confirmed')
      .reduce((sum, booking) => sum + booking.depositAmount, 0);
    const refunded = coachBookings
      .filter((booking) => booking.refundStatus === 'refunded')
      .reduce((sum, booking) => sum + booking.depositAmount, 0);
    const forfeited = coachBookings
      .filter((booking) => booking.refundStatus === 'forfeited')
      .reduce((sum, booking) => sum + booking.depositAmount, 0);
    return { confirmed, pending, attended, noShow, held, refunded, forfeited };
  }, [coachBookings]);

  const counts: Record<BookingFilter, number> = {
    all: coachBookings.length,
    confirmed: summary.confirmed,
    pending: summary.pending,
    attended: summary.attended,
    no_show: summary.noShow,
  };

  const exportBookings = () => {
    const cell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const header = [
      'Booking ID',
      'Client',
      'Phone',
      'Package',
      'Date',
      'Time',
      'Deposit',
      'Status',
      'Refund',
      'Payment ID',
      'Created At',
    ];
    const rows = filteredBookings.map((booking) =>
      [
        booking.id,
        booking.clientName,
        booking.phone,
        booking.packageTitle,
        booking.date,
        booking.time,
        booking.depositAmount,
        booking.status,
        booking.refundStatus,
        booking.razorpayPaymentId,
        booking.createdAt,
      ]
        .map(cell)
        .join(',')
    );
    const blob = new Blob([[header.join(','), ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `saketh-${coach}-training-bookings-${toLocalDateString(new Date())}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast(`${filteredBookings.length} bookings exported.`, 'success');
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border border-white/10 bg-[#0b0b0b] p-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="admin-caption font-semibold uppercase tracking-[0.07em] text-white/75">
            Coach calendars
          </p>
          <p className="mt-1 text-xs text-white/75">
            Saketh and Akash publish and manage their availability separately.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(['saketh','akash'] as const).map((id) => {
            const total = bookings.filter(
              (booking) => normalizeCoachId(booking.coachId) === id
            ).length;
            const active = coach === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setCoach(id)}
                aria-pressed={active}
                className={`inline-flex items-center gap-2 border px-4 py-2.5 admin-caption font-bold uppercase tracking-[0.07em] transition-colors ${
                  active
                    ? 'border-white bg-white text-[#080808]'
                    : 'border-white/15 text-white/75 hover:border-white/45 hover:text-white'
                }`}
              >
                {COACH_NAMES[id]}
                <span
                  className={`font-mono ${
                    active ? 'text-[#080808]/55' : 'text-white/75'
                  }`}
                >
                  {total}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {isDemo && (
        <p className="border border-dashed border-white/20 px-4 py-3 admin-caption leading-relaxed text-white/75">
          Demo mode: availability and bookings are stored in this browser only. Publish slots and
          test the attended/no-show rules freely; no real deposit is charged.
        </p>
      )}

      {/* Summary */}
      <div className="grid grid-cols-2 gap-px overflow-hidden border border-white/10 bg-white/10 lg:grid-cols-4">
        {[
          ['Confirmed', summary.confirmed, 'Confirmed bookings'],
          ['Awaiting payment', summary.pending, 'Held slots'],
          ['Attended', summary.attended, 'Attendance recorded'],
          ['No-shows', summary.noShow, 'Deposits forfeited'],
        ].map(([label, value, hint]) => (
          <div key={String(label)} className="bg-[#080808] p-5">
            <p className="admin-caption uppercase tracking-[0.07em] text-white/75">{label}</p>
            <p className="mt-2 font-serif text-3xl">{value}</p>
            <p className="mt-1 admin-caption text-white/75">{hint}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-px overflow-hidden border border-white/10 bg-white/10 sm:grid-cols-3">
        {[
          ['Deposits held', `₹${summary.held.toLocaleString('en-IN')}`, 'Awaiting attendance'],
          ['Refunded', `₹${summary.refunded.toLocaleString('en-IN')}`, 'Legacy ₹199 refunds'],
          ['Forfeited', `₹${summary.forfeited.toLocaleString('en-IN')}`, 'Cancellations & no-shows'],
        ].map(([label, value, hint]) => (
          <div key={label} className="bg-[#080808] px-5 py-4">
            <p className="admin-caption uppercase tracking-[0.07em] text-white/75">{label}</p>
            <p className="mt-1 font-mono text-lg text-white">{value}</p>
            <p className="mt-0.5 admin-caption text-white/75">{hint}</p>
          </div>
        ))}
      </div>

      {/* Availability */}
      {customOpen && (
        <section
          id="custom-slot-form"
          className="border border-white/10 bg-[#0b0b0b] p-5 md:p-6"
          aria-label="Add a custom consultation time"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-md">
              <p className="admin-caption font-semibold uppercase tracking-[0.07em] text-white/75">
                Custom time
              </p>
              <h3 className="mt-1 font-serif text-2xl text-white">Open any time that fits</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-white/75">
                The calendar always shows 09:00, 11:30, 14:00 and 16:30. Add any other start time
                here and it shows up in the public booking calendar.
              </p>
            </div>

            <form onSubmit={addCustomSlot} className="grid flex-1 gap-3 sm:grid-cols-[1fr_1fr_auto] lg:max-w-xl">
              <div>
                <label htmlFor="custom-slot-date" className={CUSTOM_LABEL_CLASS}>
                  Date
                </label>
                <input
                  id="custom-slot-date"
                  type="date"
                  required
                  value={customDate}
                  min={toTrainingDateString()}
                  max={customMaxDate}
                  onChange={(event) => setCustomDate(event.target.value)}
                  className={CUSTOM_INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="custom-slot-time" className={CUSTOM_LABEL_CLASS}>
                  Start time
                </label>
                <input
                  id="custom-slot-time"
                  type="time"
                  required
                  step={300}
                  value={customTime}
                  onChange={(event) => setCustomTime(event.target.value)}
                  className={CUSTOM_INPUT_CLASS}
                />
              </div>
              <div className="flex items-end gap-2">
                <button
                  type="submit"
                  disabled={addingCustom}
                  className="inline-flex h-[42px] items-center gap-2 bg-white px-4 admin-caption font-bold uppercase tracking-[0.07em] text-[#080808] transition-colors hover:bg-[#d4d4d4] disabled:opacity-40"
                >
                  {addingCustom ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  Open slot
                </button>
                <button
                  type="button"
                  onClick={() => setCustomOpen(false)}
                  className="inline-flex h-[42px] items-center border border-white/15 px-4 admin-caption font-bold uppercase tracking-[0.07em] text-white/75 transition-colors hover:border-white/40 hover:text-white"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </section>
      )}

      <TrainingCalendar
        hint="Scroll sideways to see more days"
        month={visibleMonth}
        onMonthChange={setVisibleMonth}
        eyebrow={`${COACH_NAMES[coach]} availability`}
        description="Tap any time box to open or close it, or use + to add a custom time. Booked and held slots stay locked."
        isLoading={loading}
        canGoPrev={visibleMonth.getTime() > firstMonth.getTime()}
        canGoNext={visibleMonth.getTime() < lastMonth.getTime()}
        minWidthClass="min-w-[62em]"
        toolbar={
          <>
            <span className="border border-white/15 px-3 py-2 font-mono admin-caption uppercase tracking-[0.07em] text-white/75">
              {openSlotCount} open
            </span>
            <button
              onClick={() => setCustomOpen((open) => !open)}
              className={`inline-flex items-center gap-2 border px-4 py-2.5 admin-caption font-bold uppercase tracking-[0.07em] transition-colors ${
                customOpen
                  ? 'border-white text-white'
                  : 'border-white/20 text-white/70 hover:border-white/50 hover:text-white'
              }`}
              aria-expanded={customOpen}
              aria-controls="custom-slot-form"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              Custom time
            </button>
            <button
              onClick={() => void publishStandard()}
              disabled={publishing}
              className="inline-flex items-center gap-2 bg-white px-4 py-2.5 admin-caption font-bold uppercase tracking-[0.07em] text-[#080808] transition-colors hover:bg-[#d4d4d4] disabled:opacity-40"
            >
              {publishing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              Publish standard
            </button>
            <button
              onClick={() => void loadData()}
              className="flex h-9 w-9 items-center justify-center border border-white/15 text-white/75 transition-colors hover:border-white/40 hover:text-white"
              aria-label="Refresh availability"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </>
        }
        renderDay={(day) => {
          if (!day.inMonth) {
            return (
              <button
                type="button"
                onClick={() => setVisibleMonth(monthStart(new Date(`${day.date}T12:00:00`)))}
                className="flex h-full w-full flex-col p-0.5 text-left text-white/75 transition-colors hover:bg-white/[0.03] hover:text-white/45"
                aria-label={`Open ${day.month} ${day.day}`}
              >
                <span className="flex w-full items-baseline justify-between gap-1">
                  <span className="admin-caption font-semibold uppercase tracking-[0.1em]">{day.weekday}</span>
                  <span className="font-serif text-base leading-none">{day.day}</span>
                </span>
                <span className="mt-auto admin-caption uppercase tracking-[0.1em]">{day.month}</span>
              </button>
            );
          }

          return (
            <div className="flex h-full w-full flex-col">
              <div className="flex items-baseline justify-between gap-1 px-0.5">
                <span
                  className={`admin-caption font-semibold uppercase tracking-[0.07em] ${
                    day.isWeekend ? 'text-white/75' : 'text-white/75'
                  }`}
                >
                  {day.weekday}
                </span>
                <span
                  className={`font-serif text-lg leading-none ${
                    day.isToday
                      ? 'flex h-6 w-6 items-center justify-center bg-white text-[#080808]'
                      : day.isWeekend
                      ? 'text-white/75'
                      : 'text-white'
                  }`}
                >
                  {day.day}
                </span>
              </div>

              <div className="mt-1.5 grid flex-1 grid-cols-1 gap-1">
                {TRAINING_TIMES.map((time) => {
                  const slot = slotFor(day.date, time);
                  const status = slot?.status ?? 'closed';
                  const past = day.isPast || isTrainingSlotPast(day.date, time);
                  const disabled = status === 'booked' || status === 'held' || past;
                  const saving = savingSlot === makeTrainingSlotId(day.date, time, coach);
                  return (
                    <button
                      key={time}
                      type="button"
                      onClick={() => toggleSlot(day.date, time)}
                      disabled={disabled || saving}
                      aria-label={`${formatTrainingTime(time)} ${past ? 'past' : status}`}
                      title={
                        past
                          ? 'Past slot'
                          : status === 'booked'
                          ? 'Booked and paid'
                          : status === 'held'
                          ? 'Held while the client pays'
                          : status === 'open'
                          ? 'Open — click to close'
                          : 'Closed — click to open'
                      }
                      className={`flex min-h-11 items-center justify-between gap-0.5 border px-1 py-0.5 font-mono admin-caption leading-none transition-colors ${slotTone(
                        status,
                        past
                      )}`}
                    >
                      <span>{time.slice(0, 5)}</span>
                      <SlotStateIcon status={status} saving={saving} />
                    </button>
                  );
                })}

                {extraSlotsFor(day.date).map((slot) => {
                  const past = day.isPast || isTrainingSlotPast(slot.date, slot.time);
                  const locked = slot.status === 'booked' || slot.status === 'held';
                  const saving = savingSlot === slot.id;
                  return (
                    <div key={slot.id} className="flex min-h-11 items-stretch gap-0.5">
                      <button
                        type="button"
                        onClick={() => toggleSlot(slot.date, slot.time)}
                        disabled={locked || past || saving}
                        aria-label={`${formatTrainingTime(slot.time)} ${past ? 'past' : slot.status}`}
                        title={
                          past
                            ? 'Past slot'
                            : locked
                            ? 'Booked or held — cannot change'
                            : slot.status === 'open'
                            ? 'Open — click to close'
                            : 'Closed — click to open'
                        }
                        className={`flex min-w-0 flex-1 items-center justify-between gap-0.5 border px-1 py-0.5 font-mono admin-caption leading-none transition-colors ${slotTone(
                          slot.status,
                          past
                        )}`}
                      >
                        <span>{slot.time.slice(0, 5)}</span>
                        <SlotStateIcon status={slot.status} saving={saving} />
                      </button>
                      {!locked && !past && (
                        <button
                          type="button"
                          onClick={() => void removeSlot(slot)}
                          disabled={saving}
                          aria-label={`Remove custom time ${formatTrainingTime(slot.time)} on ${formatTrainingDate(slot.date)}`}
                          title="Remove custom time"
                          className="flex min-h-11 w-11 shrink-0 items-center justify-center border border-white/10 text-white/75 transition-colors hover:border-white/40 hover:text-white disabled:opacity-40"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {!day.isPast && (
                <button
                  type="button"
                  onClick={() => openCustomFor(day.date)}
                  className="mt-0.5 flex w-full items-center justify-center border border-dashed border-white/10 py-0.5 text-white/75 transition-colors hover:border-white/35 hover:text-white/70"
                  aria-label={`Add a custom time on ${day.month} ${day.day}`}
                  title="Add a custom time"
                >
                  <Plus className="h-2.5 w-2.5" />
                </button>
              )}
            </div>
          );
        }}
      />



      {/* Bookings */}
      <section className="border border-white/10 bg-[#0b0b0b]">
        <div className="border-b border-white/10 p-5 md:p-7">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <p className="admin-caption font-semibold uppercase tracking-[0.07em] text-white/75">
                Deposits & consultations
              </p>
              <h2 className="mt-2 font-serif text-2xl md:text-3xl">
                {COACH_NAMES[coach]} bookings
              </h2>
              <p className="mt-2 text-xs text-white/75">
                {summary.held > 0
                  ? `₹${summary.held.toLocaleString('en-IN')} in consultation fees currently held.`
                  : 'No consultation fees are currently held.'}
                {lastUpdated
                  ? ` Last synced ${lastUpdated.toLocaleTimeString('en-US', {
                      hour: 'numeric',
                      minute: '2-digit',
                    })}.`
                  : ''}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1 xl:flex-none">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/75" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search client or phone"
                  className="w-full border border-white/15 bg-[#080808] py-2.5 pl-9 pr-3 text-xs text-white placeholder:text-white/60 focus:border-white focus:outline-none"
                />
              </div>
              <div className="flex border border-white/15">
                {(
                  [
                    ['all', 'All dates'],
                    ['upcoming', 'Upcoming'],
                    ['past', 'Past'],
                  ] as Array<['all' | 'upcoming' | 'past', string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setTimeFilter(id)}
                    className={`px-3 py-2.5 admin-caption font-bold uppercase tracking-[0.07em] transition-colors ${
                      timeFilter === id
                        ? 'bg-white text-[#080808]'
                        : 'text-white/75 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                onClick={exportBookings}
                className="inline-flex items-center gap-2 border border-white/15 px-3 py-2.5 admin-caption font-bold uppercase tracking-[0.07em] text-white/75 transition-colors hover:border-white hover:text-white"
              >
                <Download className="h-3.5 w-3.5" /> Export
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-1.5">
            {([
              ['all', 'All'],
              ['confirmed', 'Confirmed'],
              ['pending', 'Awaiting'],
              ['attended', 'Attended'],
              ['no_show', 'No-show'],
            ] as Array<[BookingFilter, string]>).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setFilter(id)}
                className={`border px-3 py-2 admin-caption font-bold uppercase tracking-[0.07em] transition-colors ${
                  filter === id
                    ? 'border-white bg-white text-[#080808]'
                    : 'border-white/15 text-white/75 hover:border-white/40 hover:text-white'
                }`}
              >
                {label}
                <span className={`ml-2 font-mono ${filter === id ? 'text-[#080808]/60' : 'text-white/75'}`}>
                  {counts[id]}
                </span>
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="p-4" aria-busy="true">
            <LoadingLabel label="Loading training bookings" />
            <SkeletonRows rows={5} rowClassName="h-16" />
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="py-16 text-center">
            <CalendarDays className="mx-auto h-7 w-7 text-white/75" />
            <p className="mt-4 font-serif text-xl text-white/75">
              {query || timeFilter !== 'all' || filter !== 'all'
                ? 'No bookings match this view.'
                : 'No bookings yet.'}
            </p>
            <p className="mt-2 text-xs text-white/75">
              New paid consultations will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/10">
            {filteredBookings.map((booking) => {
              const isNew = newIds.has(booking.id);
              const busy = actionId === booking.id;
              return (
                <article key={booking.id} className="p-5 md:p-6">
                  <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-serif text-xl text-white">{booking.clientName}</h3>
                        {isNew && (
                          <span className="bg-white px-2 py-0.5 admin-caption font-bold uppercase tracking-[0.07em] text-[#080808]">
                            New
                          </span>
                        )}
                        <span className={`border px-2 py-0.5 admin-caption font-bold uppercase tracking-[0.07em] ${statusClasses(booking.status)}`}>
                          {STATUS_LABELS[booking.status]}
                        </span>
                      </div>

                      {coach==='saketh' && booking.razorpayPaymentId && booking.refundStatus!=='refunded' &&
                        ['confirmed','attended'].includes(booking.status) && <BookingDietIntake id={booking.id} admin/>}
                      {booking.packageId?.startsWith('ak-') && ['confirmed','attended'].includes(booking.status) &&
                        <BookingApplication booking={booking.id}/>}
                      <div className="mt-3 grid gap-x-6 gap-y-2 text-xs text-white/75 sm:grid-cols-2">
                        <a href={`tel:${booking.phone}`} className="inline-flex items-center gap-2 hover:text-white">
                          <Phone className="h-3.5 w-3.5 text-white/75" />
                          {booking.phone}
                        </a>
                        {booking.clientEmail && (
                          <a
                            href={`mailto:${booking.clientEmail}`}
                            className="inline-flex items-center gap-2 break-all hover:text-white"
                          >
                            <Mail className="h-3.5 w-3.5 text-white/75" />
                            {booking.clientEmail}
                          </a>
                        )}
                        <span className="inline-flex items-center gap-2">
                          <CreditCard className="h-3.5 w-3.5 text-white/75" />
                          {booking.packageTitle} &middot; ₹{booking.depositAmount} fee
                        </span>
                        <span className="inline-flex items-center gap-2">
                          <CalendarDays className="h-3.5 w-3.5 text-white/75" />
                          {formatTrainingDate(booking.date)}
                        </span>
                        <span className="inline-flex items-center gap-2">
                          <Clock3 className="h-3.5 w-3.5 text-white/75" />
                          {formatTrainingTime(booking.time)}
                        </span>
                        {booking.meetingLink && (
                          <a
                            href={booking.meetingLink}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 text-white/70 hover:text-white"
                          >
                            <Video className="h-3.5 w-3.5 text-white/75" />
                            {booking.meetingSentAt ? 'Meeting link emailed' : 'Meeting link saved'}
                          </a>
                        )}
                      </div>

                      <p className="mt-3 font-mono admin-caption uppercase tracking-[0.07em] text-white/75">
                        {booking.id}
                        {booking.razorpayPaymentId ? ` · ${booking.razorpayPaymentId}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-shrink-0 flex-wrap items-center gap-2">
                      {(booking.status === 'confirmed' || booking.status === 'attended') && (
                        <button
                          onClick={() =>
                            meetingFor === booking.id ? setMeetingFor(null) : openMeetingForm(booking)
                          }
                          disabled={busy}
                          className="inline-flex items-center gap-2 border border-white/30 px-4 py-2.5 admin-caption font-bold uppercase tracking-[0.07em] text-white transition-colors hover:border-white hover:bg-white/[0.06] disabled:opacity-40"
                        >
                          <Video className="h-3.5 w-3.5" />
                          {booking.meetingSentAt
                            ? 'Resend meeting link'
                            : booking.meetingLink
                            ? 'Send meeting link'
                            : 'Add meeting link'}
                        </button>
                      )}
                      {booking.status === 'confirmed' && (
                        <>
                          <button
                            onClick={() => void handleRefund(booking)}
                            disabled={busy}
                            className="inline-flex items-center gap-2 bg-white px-4 py-2.5 admin-caption font-bold uppercase tracking-[0.07em] text-[#080808] transition-colors hover:bg-[#d4d4d4] disabled:opacity-40"
                          >
                            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
                            {booking.refundStatus === 'due' ? `Attended · refund ₹${booking.depositAmount}` : 'Mark attended'}
                          </button>
                          <button
                            onClick={() => void handleNoShow(booking)}
                            disabled={busy}
                            className="inline-flex items-center gap-2 border border-white/20 px-4 py-2.5 admin-caption font-bold uppercase tracking-[0.07em] text-white/75 transition-colors hover:border-white/50 hover:text-white disabled:opacity-40"
                          >
                            <UserX className="h-3.5 w-3.5" />
                            No-show
                          </button>
                        </>
                      )}

                      {booking.status === 'pending_payment' && (
                        <button
                          onClick={() => void handleRelease(booking)}
                          disabled={busy}
                          className="inline-flex items-center gap-2 border border-white/20 px-4 py-2.5 admin-caption font-bold uppercase tracking-[0.07em] text-white/75 transition-colors hover:border-white/50 hover:text-white disabled:opacity-40"
                        >
                          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Ban className="h-3.5 w-3.5" />}
                          Release held slot
                        </button>
                      )}

                      {booking.status === 'attended' && (
                        <span className="inline-flex items-center gap-2 border border-white/20 px-4 py-2.5 admin-caption font-semibold uppercase tracking-[0.07em] text-white/75">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {booking.refundStatus === 'refunded'
                            ? `₹${booking.depositAmount} refunded`
                            : booking.refundStatus === 'not_due' ? 'Attended · membership credit' : 'Refund pending'}
                        </span>
                      )}

                      {booking.status === 'no_show' && (
                        <span className="inline-flex items-center gap-2 border border-white/10 px-4 py-2.5 admin-caption font-semibold uppercase tracking-[0.07em] text-white/75">
                          <UserX className="h-3.5 w-3.5" />
                          Deposit forfeited
                        </span>
                      )}

                      {booking.status === 'cancelled' && (
                        <span className="inline-flex items-center gap-2 border border-white/10 px-4 py-2.5 admin-caption font-semibold uppercase tracking-[0.07em] text-white/75">
                          Cancelled
                        </span>
                      )}
                    </div>
                  </div>

                  {meetingFor === booking.id && (
                    <form
                      onSubmit={(event) => void handleSendMeeting(event, booking)}
                      className="mt-4 border border-white/15 bg-white/[0.03] p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="inline-flex items-center gap-2 admin-caption font-semibold uppercase tracking-[0.07em] text-white/70">
                            <Video className="h-3.5 w-3.5" />
                            Consultation meeting link
                          </p>
                          <p className="mt-1.5 admin-caption leading-relaxed text-white/75">
                            Saved to this booking, shown on the client dashboard, and emailed when
                            Resend is configured.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setMeetingFor(null)}
                          aria-label="Close meeting link form"
                          className="text-white/75 transition-colors hover:text-white"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] lg:items-end">
                        <label className="block">
                          <span className={CUSTOM_LABEL_CLASS}>Zoom or Google Meet URL</span>
                          <input
                            type="url"
                            required
                            value={meetingLink}
                            onChange={(event) => setMeetingLink(event.target.value)}
                            placeholder="https://meet.google.com/..."
                            className={CUSTOM_INPUT_CLASS}
                          />
                        </label>
                        <label className="block">
                          <span className={CUSTOM_LABEL_CLASS}>Client email</span>
                          <input
                            type="email"
                            value={meetingEmail}
                            onChange={(event) => setMeetingEmail(event.target.value)}
                            placeholder="client@example.com"
                            className={CUSTOM_INPUT_CLASS}
                          />
                        </label>
                        <button
                          type="submit"
                          disabled={sendingMeeting}
                          className="inline-flex h-[42px] items-center justify-center gap-2 bg-white px-5 admin-caption font-bold uppercase tracking-[0.07em] text-[#080808] transition-colors hover:bg-[#d4d4d4] disabled:opacity-40"
                        >
                          {sendingMeeting ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Send className="h-3.5 w-3.5" />
                          )}
                          {sendingMeeting ? 'Sending…' : 'Send to client'}
                        </button>
                      </div>
                    </form>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <p className="border border-dashed border-white/15 px-4 py-3 admin-caption leading-relaxed text-white/75">
        Registration fees are credited towards the first membership. Apply credit manually using the booking reference. Legacy ₹199 deposits are refunded after attendance. Refunds in live mode are issued through Razorpay and
        recorded against the original payment.
      </p>
    </div>
  );
}
