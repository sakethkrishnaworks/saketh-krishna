'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  CreditCard,
  Download,
  Loader2,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  UserX,
} from 'lucide-react';
import { TrainingBooking, TrainingSlot } from '../types';
import {
  TRAINING_DEPOSIT,
  TRAINING_TIMES,
  TRAINING_UPDATED_EVENT,
  countUnseenDemoBookings,
  formatTrainingDate,
  formatTrainingTime,
  getDemoBookings,
  getDemoSlots,
  isTrainingSlotPast,
  makeTrainingSlotId,
  markDemoBookingsSeen,
  monthGridDates,
  monthGridRange,
  monthLabel,
  monthStart,
  normalizeTrainingBooking,
  normalizeTrainingSlot,
  saveDemoSlots,
  shiftMonth,
  toLocalDateString,
  updateDemoBooking,
  upsertDemoSlot,
} from '../lib/training';
import { supabase } from '../lib/supabase';
import { authedFetch } from '../lib/api';
import { useToast } from './ToastProvider';
import { LoadingLabel, SkeletonRows } from './Skeleton';
import TrainingCalendar from './TrainingCalendar';
import TrainingPackagesAdmin from './TrainingPackagesAdmin';

interface TrainingAdminProps {
  isDemo: boolean;
  onUnseenChange?: (count: number) => void;
}

type BookingFilter = 'all' | 'confirmed' | 'attended' | 'no_show' | 'pending';

const STANDARD_TIMES = ['09:00', '11:30', '16:30'];

const STATUS_LABELS: Record<TrainingBooking['status'], string> = {
  pending_payment: 'Awaiting payment',
  confirmed: 'Confirmed',
  attended: 'Attended',
  no_show: 'No-show',
  cancelled: 'Cancelled',
};

function statusClasses(status: TrainingBooking['status']): string {
  if (status === 'confirmed') return 'border-white bg-white text-[#080808]';
  if (status === 'attended') return 'border-white/40 text-white';
  if (status === 'no_show' || status === 'cancelled') return 'border-white/15 text-white/40';
  return 'border-dashed border-white/25 text-white/60';
}

export default function TrainingAdmin({ isDemo, onUnseenChange }: TrainingAdminProps) {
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
  const [filter, setFilter] = useState<BookingFilter>('all');
  const [query, setQuery] = useState('');
  const [timeFilter, setTimeFilter] = useState<'all' | 'upcoming' | 'past'>('all');
  const [actionId, setActionId] = useState<string | null>(null);
  const [newIds, setNewIds] = useState<Set<string>>(new Set());
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const knownBookingIds = useRef<Set<string>>(new Set());
  const firstLoad = useRef(true);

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
    slots.find((slot) => slot.date === date && slot.time === time);

  const openSlotCount = slots.filter(
    (slot) => slot.status === 'open' && !isTrainingSlotPast(slot.date, slot.time)
  ).length;

  const persistSlot = async (slot: TrainingSlot) => {
    if (slot.status === 'booked' || slot.status === 'held') return;
    setSavingSlot(slot.id);
    try {
      if (isDemo) {
        const next = upsertDemoSlot(slot);
        setSlots(next);
      } else {
        const { error } = await supabase.from('training_slots').upsert(
          {
            id: slot.id,
            slot_date: slot.date,
            slot_time: slot.time,
            status: slot.status,
            hold_expires_at: null,
          },
          { onConflict: 'id' }
        );
        if (error) throw error;
        setSlots((current) => {
          const index = current.findIndex((entry) => entry.id === slot.id);
          return index >= 0
            ? current.map((entry) => (entry.id === slot.id ? slot : entry))
            : [...current, slot];
        });
      }
    } catch (err) {
      console.error('Training slot save failed:', err);
      toast('Could not update this slot.', 'error');
    } finally {
      setSavingSlot(null);
    }
  };

  const toggleSlot = (date: string, time: string) => {
    const existing = slotFor(date, time);
    if (existing && (existing.status === 'booked' || existing.status === 'held')) return;
    const nextStatus = existing?.status === 'open' ? 'closed' : 'open';
    void persistSlot({
      id: makeTrainingSlotId(date, time),
      date,
      time,
      status: nextStatus,
    });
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
          const id = makeTrainingSlotId(day.date, time);
          const existing = nextSlots.get(id);
          if (existing && (existing.status === 'booked' || existing.status === 'held')) continue;
          nextSlots.set(id, {
            id,
            date: day.date,
            time,
            status: 'open',
          });
        }
      }
      const merged = [...nextSlots.values()];

      if (isDemo) {
        saveDemoSlots(merged);
        setSlots(merged);
      } else {
        const { error } = await supabase.from('training_slots').upsert(
          merged.map((slot) => ({
            id: slot.id,
            slot_date: slot.date,
            slot_time: slot.time,
            status: slot.status,
            hold_expires_at: null,
          })),
          { onConflict: 'id' }
        );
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
          (entry) => entry.date === booking.date && entry.time === booking.time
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
    return bookings.filter((booking) => {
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
        booking.packageTitle,
        booking.id,
        booking.razorpayPaymentId,
        booking.razorpayOrderId,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(search));
    });
  }, [bookings, filter, query, timeFilter]);

  const summary = useMemo(() => {
    const confirmed = bookings.filter((booking) => booking.status === 'confirmed').length;
    const pending = bookings.filter((booking) => booking.status === 'pending_payment').length;
    const attended = bookings.filter((booking) => booking.status === 'attended').length;
    const noShow = bookings.filter((booking) => booking.status === 'no_show').length;
    const held = bookings
      .filter((booking) => booking.status === 'confirmed')
      .reduce((sum, booking) => sum + booking.depositAmount, 0);
    const refunded = bookings
      .filter((booking) => booking.refundStatus === 'refunded')
      .reduce((sum, booking) => sum + booking.depositAmount, 0);
    const forfeited = bookings
      .filter((booking) => booking.refundStatus === 'forfeited')
      .reduce((sum, booking) => sum + booking.depositAmount, 0);
    return { confirmed, pending, attended, noShow, held, refunded, forfeited };
  }, [bookings]);

  const counts: Record<BookingFilter, number> = {
    all: bookings.length,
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
    link.download = `saketh-training-bookings-${toLocalDateString(new Date())}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast(`${filteredBookings.length} bookings exported.`, 'success');
  };

  return (
    <div className="space-y-8">
      {isDemo && (
        <p className="border border-dashed border-white/20 px-4 py-3 text-[10px] leading-relaxed text-white/45">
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
            <p className="text-[9px] uppercase tracking-[0.18em] text-white/35">{label}</p>
            <p className="mt-2 font-serif text-3xl">{value}</p>
            <p className="mt-1 text-[9px] text-white/30">{hint}</p>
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
            <p className="text-[9px] uppercase tracking-[0.18em] text-white/35">{label}</p>
            <p className="mt-1 font-mono text-lg text-white">{value}</p>
            <p className="mt-0.5 text-[9px] text-white/30">{hint}</p>
          </div>
        ))}
      </div>

      {/* Availability */}
      <TrainingCalendar
        month={visibleMonth}
        onMonthChange={setVisibleMonth}
        eyebrow="Consultation availability"
        description="Tap any time box to open or close it. Booked and held slots stay locked."
        isLoading={loading}
        canGoPrev={visibleMonth.getTime() > firstMonth.getTime()}
        canGoNext={visibleMonth.getTime() < lastMonth.getTime()}
        minWidthClass="min-w-[760px]"
        toolbar={
          <>
            <span className="border border-white/15 px-3 py-2 font-mono text-[9px] uppercase tracking-[0.16em] text-white/45">
              {openSlotCount} open
            </span>
            <button
              onClick={() => void publishStandard()}
              disabled={publishing}
              className="inline-flex items-center gap-2 bg-white px-4 py-2.5 text-[9px] font-bold uppercase tracking-[0.16em] text-[#080808] transition-colors hover:bg-[#d4d4d4] disabled:opacity-40"
            >
              {publishing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              Publish standard
            </button>
            <button
              onClick={() => void loadData()}
              className="flex h-9 w-9 items-center justify-center border border-white/15 text-white/50 transition-colors hover:border-white/40 hover:text-white"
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
                className="flex h-full w-full flex-col p-0.5 text-left text-white/20 transition-colors hover:bg-white/[0.03] hover:text-white/45"
                aria-label={`Open ${day.month} ${day.day}`}
              >
                <span className="flex w-full items-baseline justify-between gap-1">
                  <span className="text-[7px] font-semibold uppercase tracking-[0.1em]">{day.weekday}</span>
                  <span className="font-serif text-base leading-none">{day.day}</span>
                </span>
                <span className="mt-auto text-[7px] uppercase tracking-[0.1em]">{day.month}</span>
              </button>
            );
          }

          return (
            <div className="flex h-full w-full flex-col">
              <div className="flex items-baseline justify-between gap-1 px-0.5">
                <span
                  className={`text-[7px] font-semibold uppercase tracking-[0.12em] ${
                    day.isWeekend ? 'text-white/30' : 'text-white/45'
                  }`}
                >
                  {day.weekday}
                </span>
                <span
                  className={`font-serif text-lg leading-none ${
                    day.isToday
                      ? 'flex h-6 w-6 items-center justify-center bg-white text-[#080808]'
                      : day.isWeekend
                      ? 'text-white/40'
                      : 'text-white'
                  }`}
                >
                  {day.day}
                </span>
              </div>

              <div className="mt-1.5 grid flex-1 grid-cols-2 gap-0.5">
                {TRAINING_TIMES.map((time) => {
                  const slot = slotFor(day.date, time);
                  const status = slot?.status ?? 'closed';
                  const past = day.isPast || isTrainingSlotPast(day.date, time);
                  const disabled = status === 'booked' || status === 'held' || past;
                  const saving = savingSlot === makeTrainingSlotId(day.date, time);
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
                      className={`flex min-h-[18px] items-center justify-between gap-0.5 border px-1 py-0.5 font-mono text-[7px] leading-none transition-colors ${
                        past
                          ? 'cursor-not-allowed border-white/[0.06] text-white/15'
                          : status === 'open'
                          ? 'border-white/45 bg-white/[0.07] text-white'
                          : status === 'booked'
                          ? 'cursor-not-allowed border-white bg-white text-[#080808]'
                          : status === 'held'
                          ? 'cursor-not-allowed border-dashed border-white/30 text-white/50'
                          : 'border-white/10 text-white/30 hover:border-white/30 hover:text-white/70'
                      }`}
                    >
                      <span>{time.slice(0, 5)}</span>
                      {saving ? (
                        <Loader2 className="h-2 w-2 animate-spin" />
                      ) : status === 'open' ? (
                        <Check className="h-2 w-2" />
                      ) : status === 'booked' ? (
                        <CreditCard className="h-2 w-2" />
                      ) : status === 'held' ? (
                        <Clock3 className="h-2 w-2" />
                      ) : (
                        <Ban className="h-2 w-2" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        }}
      />

      <TrainingPackagesAdmin isDemo={isDemo} />

      {/* Bookings */}
      <section className="border border-white/10 bg-[#0b0b0b]">
        <div className="border-b border-white/10 p-5 md:p-7">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/40">
                Deposits & consultations
              </p>
              <h2 className="mt-2 font-serif text-2xl md:text-3xl">Training bookings</h2>
              <p className="mt-2 text-[11px] text-white/40">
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
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/25" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search client or phone"
                  className="w-full border border-white/15 bg-[#080808] py-2.5 pl-9 pr-3 text-xs text-white placeholder:text-white/25 focus:border-white focus:outline-none"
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
                    className={`px-3 py-2.5 text-[9px] font-bold uppercase tracking-[0.12em] transition-colors ${
                      timeFilter === id
                        ? 'bg-white text-[#080808]'
                        : 'text-white/45 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                onClick={exportBookings}
                className="inline-flex items-center gap-2 border border-white/15 px-3 py-2.5 text-[9px] font-bold uppercase tracking-[0.14em] text-white/55 transition-colors hover:border-white hover:text-white"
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
                className={`border px-3 py-2 text-[9px] font-bold uppercase tracking-[0.14em] transition-colors ${
                  filter === id
                    ? 'border-white bg-white text-[#080808]'
                    : 'border-white/15 text-white/50 hover:border-white/40 hover:text-white'
                }`}
              >
                {label}
                <span className={`ml-2 font-mono ${filter === id ? 'text-[#080808]/60' : 'text-white/25'}`}>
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
            <CalendarDays className="mx-auto h-7 w-7 text-white/20" />
            <p className="mt-4 font-serif text-xl text-white/60">
              {query || timeFilter !== 'all' || filter !== 'all'
                ? 'No bookings match this view.'
                : 'No bookings yet.'}
            </p>
            <p className="mt-2 text-[11px] text-white/35">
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
                          <span className="bg-white px-2 py-0.5 text-[8px] font-bold uppercase tracking-[0.16em] text-[#080808]">
                            New
                          </span>
                        )}
                        <span className={`border px-2 py-0.5 text-[8px] font-bold uppercase tracking-[0.14em] ${statusClasses(booking.status)}`}>
                          {STATUS_LABELS[booking.status]}
                        </span>
                      </div>

                      <div className="mt-3 grid gap-x-6 gap-y-2 text-[11px] text-white/55 sm:grid-cols-2">
                        <a href={`tel:${booking.phone}`} className="inline-flex items-center gap-2 hover:text-white">
                          <Phone className="h-3.5 w-3.5 text-white/35" />
                          {booking.phone}
                        </a>
                        <span className="inline-flex items-center gap-2">
                          <CreditCard className="h-3.5 w-3.5 text-white/35" />
                          {booking.packageTitle} &middot; ₹{booking.depositAmount} deposit
                        </span>
                        <span className="inline-flex items-center gap-2">
                          <CalendarDays className="h-3.5 w-3.5 text-white/35" />
                          {formatTrainingDate(booking.date)}
                        </span>
                        <span className="inline-flex items-center gap-2">
                          <Clock3 className="h-3.5 w-3.5 text-white/35" />
                          {formatTrainingTime(booking.time)}
                        </span>
                      </div>

                      <p className="mt-3 font-mono text-[9px] uppercase tracking-[0.12em] text-white/25">
                        {booking.id}
                        {booking.razorpayPaymentId ? ` · ${booking.razorpayPaymentId}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-shrink-0 flex-wrap items-center gap-2">
                      {booking.status === 'confirmed' && (
                        <>
                          <button
                            onClick={() => void handleRefund(booking)}
                            disabled={busy}
                            className="inline-flex items-center gap-2 bg-white px-4 py-2.5 text-[9px] font-bold uppercase tracking-[0.14em] text-[#080808] transition-colors hover:bg-[#d4d4d4] disabled:opacity-40"
                          >
                            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
                            {booking.refundStatus === 'due' ? `Attended · refund ₹${booking.depositAmount}` : 'Mark attended'}
                          </button>
                          <button
                            onClick={() => void handleNoShow(booking)}
                            disabled={busy}
                            className="inline-flex items-center gap-2 border border-white/20 px-4 py-2.5 text-[9px] font-bold uppercase tracking-[0.14em] text-white/60 transition-colors hover:border-white/50 hover:text-white disabled:opacity-40"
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
                          className="inline-flex items-center gap-2 border border-white/20 px-4 py-2.5 text-[9px] font-bold uppercase tracking-[0.14em] text-white/60 transition-colors hover:border-white/50 hover:text-white disabled:opacity-40"
                        >
                          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Ban className="h-3.5 w-3.5" />}
                          Release held slot
                        </button>
                      )}

                      {booking.status === 'attended' && (
                        <span className="inline-flex items-center gap-2 border border-white/20 px-4 py-2.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-white/60">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {booking.refundStatus === 'refunded'
                            ? `₹${booking.depositAmount} refunded`
                            : booking.refundStatus === 'not_due' ? 'Attended · membership credit' : 'Refund pending'}
                        </span>
                      )}

                      {booking.status === 'no_show' && (
                        <span className="inline-flex items-center gap-2 border border-white/10 px-4 py-2.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-white/35">
                          <UserX className="h-3.5 w-3.5" />
                          Deposit forfeited
                        </span>
                      )}

                      {booking.status === 'cancelled' && (
                        <span className="inline-flex items-center gap-2 border border-white/10 px-4 py-2.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-white/30">
                          Cancelled
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <p className="border border-dashed border-white/15 px-4 py-3 text-[10px] leading-relaxed text-white/35">
        New consultations cost ₹{TRAINING_DEPOSIT}, redeemable against the first membership. Apply credit manually using the booking reference. Legacy ₹199 deposits are refunded after attendance. Refunds in live mode are issued through Razorpay and
        recorded against the original payment.
      </p>
    </div>
  );
}
