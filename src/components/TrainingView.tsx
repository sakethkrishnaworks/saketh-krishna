'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock3,
  CreditCard,
  Info,
  Loader2,
  Phone,
  ShieldCheck,
  Sparkles,
  User,
  XCircle,
} from 'lucide-react';
import { ASSET_IMAGES } from '../data';
import { ActiveTab, TrainingBooking, TrainingPackage, TrainingSlot } from '../types';
import {
  TRAINING_DEPOSIT,
  CONSULTATION_POLICY,
  TRAINING_PACKAGES,
  TRAINING_UPDATED_EVENT,
  addDemoBooking,
  formatTrainingDate,
  formatTrainingTime,
  getDemoSlots,
  isTrainingSlotPast,
  isValidTrainingPhone,
  monthGridDates,
  monthGridRange,
  monthStart,
  normalizeTrainingBooking,
  normalizeTrainingPackage,
  normalizeTrainingSlot,
  shiftMonth,
  upsertDemoSlot,
} from '../lib/training';
import { fetchTrainingAvailability } from '../lib/trainingAvailability';
import { authedFetch } from '../lib/api';
import { supabase } from '../lib/supabase';
import { useSiteContent } from './SiteContentProvider';
import TrainingCalendar from './TrainingCalendar';
import SmartImage from './SmartImage';
import { LoadingLabel, Skeleton } from './Skeleton';

interface TrainingViewProps {
  onNavigate: (tab: ActiveTab) => void;
  userName?: string;
  isDemo: boolean;
}

const PACKAGE_IMAGES: Record<string, string> = {
  foundation: '/images/coaching/athlete-portrait.jpg',
  performance: '/images/coaching/competition.jpg',
  elite: '/images/coaching/stage-pose.jpg',
};

function scrollToId(id: string) {
  window.setTimeout(() => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 40);
}

export default function TrainingView({ onNavigate, userName, isDemo }: TrainingViewProps) {
  const { content } = useSiteContent();
  const [packages, setPackages] = useState<TrainingPackage[]>(TRAINING_PACKAGES);
  const [selectedPackageId, setSelectedPackageId] = useState<string | null>(null);
  const [slots, setSlots] = useState<TrainingSlot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(true);
  const [slotsError, setSlotsError] = useState('');
  const availabilityRequest = useRef<AbortController | null>(null);
  const [visibleMonth, setVisibleMonth] = useState(() => monthStart(new Date()));
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [clientName, setClientName] = useState(userName ?? '');
  const [phone, setPhone] = useState('');
  const [acceptedPolicy, setAcceptedPolicy] = useState(false);
  const [isPaying, setIsPaying] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState('');
  const [error, setError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState<TrainingBooking | null>(null);

  const calendarDays = useMemo(() => monthGridDates(visibleMonth), [visibleMonth]);
  const firstMonth = useMemo(() => monthStart(new Date()), []);
  const lastMonth = useMemo(() => shiftMonth(firstMonth, 5), [firstMonth]);
  const selectedPackage = packages.find((entry) => entry.id === selectedPackageId);

  const loadPackages = useCallback(async () => {
    if (isDemo) {
      setPackages(TRAINING_PACKAGES);
      return;
    }
    try {
      const { data, error: packageError } = await supabase
        .from('training_packages')
        .select('*')
        .order('sort_order', { ascending: true });
      if (!packageError && data?.length) {
        setPackages(data.map(normalizeTrainingPackage));
      } else {
        setPackages(TRAINING_PACKAGES);
      }
    } catch (err) {
      console.error('Training packages failed to load:', err);
      setPackages(TRAINING_PACKAGES);
    }
  }, [isDemo]);

  const loadSlots = useCallback(async () => {
    availabilityRequest.current?.abort();
    const controller = new AbortController();
    availabilityRequest.current = controller;
    if (isDemo) {
      setSlots(getDemoSlots());
      setSlotsLoading(false);
      setSlotsError('');
      return;
    }

    setSlotsLoading(true);
    setSlotsError('');
    // A previous month's availability must never remain bookable while loading.
    setSlots([]);
    try {
      const range = monthGridRange(visibleMonth);
      const available = await fetchTrainingAvailability(range.start, range.end, controller.signal);
      if (!controller.signal.aborted) setSlots(available);
    } catch (error) {
      if (controller.signal.aborted) return;
      setSlots([]);
      setSlotsError(error instanceof Error ? error.message : 'Consultation availability could not be loaded. Please retry.');
    } finally {
      if (!controller.signal.aborted) setSlotsLoading(false);
    }
  }, [isDemo, visibleMonth]);

  useEffect(() => {
    void loadPackages();
  }, [loadPackages]);

  useEffect(() => {
    void loadSlots();

    const handleUpdate = () => {
      if (isDemo) setSlots(getDemoSlots());
      else void loadSlots();
    };
    const handleFocus = () => void loadSlots();

    window.addEventListener(TRAINING_UPDATED_EVENT, handleUpdate);
    window.addEventListener('focus', handleFocus);
    return () => {
      window.removeEventListener(TRAINING_UPDATED_EVENT, handleUpdate);
      window.removeEventListener('focus', handleFocus);
      availabilityRequest.current?.abort();
    };
  }, [isDemo, loadSlots]);

  // Keep the name prefilled if auth resolves after the first render.
  useEffect(() => {
    if (!clientName && userName) setClientName(userName);
  }, [clientName, userName]);

  const openSlots = useMemo(
    () =>
      slots.filter(
        (slot) =>
          slot.status === 'open' &&
          slot.date >= calendarDays[0].date &&
          !isTrainingSlotPast(slot.date, slot.time)
      ),
    [calendarDays, slots]
  );

  const datesWithAvailability = useMemo(() => {
    const set = new Set(openSlots.map((slot) => slot.date));
    return set;
  }, [openSlots]);

  const timesForDate = useMemo(
    () =>
      openSlots
        .filter((slot) => slot.date === selectedDate)
        .sort((a, b) => a.time.localeCompare(b.time)),
    [openSlots, selectedDate]
  );

  // Select the first published date in the visible month, and keep the time valid.
  useEffect(() => {
    const selectedIsVisible = calendarDays.some(
      (day) => day.inMonth && day.date === selectedDate
    );
    if (selectedDate && selectedIsVisible && datesWithAvailability.has(selectedDate)) return;
    const first = calendarDays.find(
      (day) => day.inMonth && datesWithAvailability.has(day.date) && !day.isPast
    );
    setSelectedDate(first?.date ?? '');
    setSelectedTime('');
  }, [calendarDays, datesWithAvailability, selectedDate]);

  useEffect(() => {
    if (!selectedTime) return;
    if (!timesForDate.some((slot) => slot.time === selectedTime)) setSelectedTime('');
  }, [selectedTime, timesForDate]);

  const handleMonthChange = (next: Date) => {
    setVisibleMonth(next);
    setSelectedDate('');
    setSelectedTime('');
  };

  const handleSelectPackage = (id: string) => {
    setSelectedPackageId(id);
    setConfirmedBooking(null);
    setError('');
    setPaymentMessage('');
    scrollToId('training-consultation');
  };

  const resetFlow = () => {
    setConfirmedBooking(null);
    setSelectedPackageId(null);
    setSelectedTime('');
    setPhone('');
    setAcceptedPolicy(false);
    setError('');
    setPaymentMessage('');
    scrollToId('training-packages');
  };

  const releasePendingBooking = async (bookingId: string) => {
    try {
      await authedFetch('/api/training/release', {
        method: 'POST',
        body: JSON.stringify({ bookingId }),
      });
    } catch (err) {
      console.error('Could not release pending training slot:', err);
    }
  };

  const handleConfirm = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setPaymentMessage('');

    if (!selectedPackage) {
      setError('Please choose a training package first.');
      return;
    }
    if (!selectedDate || !selectedTime) {
      setError('Please choose an available consultation date and time.');
      return;
    }
    if (clientName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!isValidTrainingPhone(phone)) {
      setError('Please enter a valid phone number with 10–15 digits.');
      return;
    }
    if (!acceptedPolicy) {
      setError('Please acknowledge the ₹299 consultation policy before continuing.');
      return;
    }
    if (isPaying) return;

    setIsPaying(true);

    // Offline demo: record the booking locally, never charge a card.
    if (isDemo) {
      const chosenSlot = openSlots.find(
        (slot) => slot.date === selectedDate && slot.time === selectedTime
      );
      if (!chosenSlot) {
        setError('That consultation slot is no longer available. Please choose another time.');
        setIsPaying(false);
        return;
      }
      const demoBooking: TrainingBooking = {
        id: `demo_training_${Date.now()}`,
        packageId: selectedPackage.id,
        packageTitle: selectedPackage.title,
        clientName: clientName.trim(),
        phone: phone.trim(),
        date: selectedDate,
        time: selectedTime,
        depositAmount: TRAINING_DEPOSIT,
        currency: 'INR',
        razorpayOrderId: 'demo_order',
        razorpayPaymentId: 'demo_payment',
        status: 'confirmed',
        adminSeen: false,
        refundStatus: 'not_due',
        createdAt: new Date().toISOString(),
      };
      addDemoBooking(demoBooking);
      upsertDemoSlot({ ...chosenSlot, status: 'booked' });
      setSlots(getDemoSlots());
      setConfirmedBooking(demoBooking);
      setIsPaying(false);
      scrollToId('training-confirmed');
      return;
    }

    if (typeof window === 'undefined' || !window.Razorpay) {
      setError('The payment gateway is still loading. Please try again in a moment.');
      setIsPaying(false);
      return;
    }

    try {
      const createResponse = await authedFetch('/api/training/create-order', {
        method: 'POST',
        body: JSON.stringify({
          packageId: selectedPackage.id,
          name: clientName.trim(),
          phone: phone.trim(),
          date: selectedDate,
          time: selectedTime,
        }),
      });
      const order = await createResponse.json();
      if (!createResponse.ok || !order.order_id || !order.booking_id) {
        throw new Error(order.error || 'Could not start the consultation payment. Please try again.');
      }

      await new Promise<void>((resolve, reject) => {
        let settled = false;

        const finish = () => {
          if (settled) return;
          settled = true;
          resolve();
        };

        const options = {
          key: order.key_id || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
          amount: order.amount,
          currency: order.currency,
          order_id: order.order_id,
          name: 'Fit Kaizen',
          description: `${selectedPackage.title} consultation fee`,
          prefill: { name: clientName.trim(), contact: phone.trim() },
          theme: { color: '#080808' },
          handler: async (response: {
            razorpay_payment_id: string;
            razorpay_order_id: string;
            razorpay_signature: string;
          }) => {
            try {
              const verifyResponse = await authedFetch('/api/training/verify', {
                method: 'POST',
                body: JSON.stringify({
                  bookingId: order.booking_id,
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                }),
              });
              const verified = await verifyResponse.json();
              if (!verifyResponse.ok || !verified.booking) {
                throw new Error(
                  verified.error ||
                    'Payment was received but the booking could not be confirmed. Please contact support.'
                );
              }

              const booking = normalizeTrainingBooking(verified.booking);
              setConfirmedBooking(booking);
              setSlots((current) =>
                current.map((slot) =>
                  slot.date === booking.date && slot.time === booking.time
                    ? { ...slot, status: 'booked' }
                    : slot
                )
              );
              finish();
              scrollToId('training-confirmed');
            } catch (verifyError) {
              reject(verifyError);
            }
          },
          modal: {
            ondismiss: () => {
              void releasePendingBooking(order.booking_id);
              setPaymentMessage('Payment cancelled. Your consultation slot was released.');
              finish();
            },
          },
        };

        const razorpay = new window.Razorpay(options);
        razorpay.on('payment.failed', (failure) => {
          void releasePendingBooking(order.booking_id);
          setError(failure.error?.description || 'Payment failed. Please try another method.');
          finish();
        });
        razorpay.open();
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The consultation payment could not be completed.');
    } finally {
      setIsPaying(false);
    }
  };

  return (
    <div className="bg-[#080808] text-white">
      {/* ---------------------------------------------------------------- Hero */}
      <section className="border-b border-white/10">
        <div className="mx-auto grid max-w-[1440px] lg:grid-cols-12">
          <div className="flex flex-col justify-center px-5 pb-14 pt-28 md:px-8 md:pt-36 lg:col-span-7 lg:px-10 lg:pb-20 lg:pt-40">
            <div className="flex items-center gap-3">
              <span className="h-px w-8 bg-white/40" />
              <p className="text-[9px] font-semibold uppercase tracking-[0.34em] text-white/50">
                {content.training.eyebrow}
              </p>
            </div>

            <h1 className="mt-7 max-w-4xl font-serif text-[clamp(2.9rem,6.6vw,5.9rem)] leading-[0.95] tracking-[-0.035em]">
              {content.training.heading}
            </h1>

            <p className="mt-7 max-w-xl text-sm leading-relaxed text-white/60 md:text-base">
              {content.training.intro}
            </p>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <button
                onClick={() => scrollToId('training-packages')}
                className="group inline-flex items-center justify-center gap-3 bg-white px-7 py-4 text-[10px] font-bold uppercase tracking-[0.18em] text-[#080808] transition-colors hover:bg-[#d4d4d4]"
              >
                Choose a package
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </button>
              <button
                onClick={() => scrollToId('training-deposit-policy')}
                className="group inline-flex items-center justify-center gap-3 border border-white/25 px-7 py-4 text-[10px] font-bold uppercase tracking-[0.18em] text-white transition-colors hover:border-white hover:bg-white/[0.04]"
              >
                How the fee works
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </button>
            </div>

            <dl className="mt-12 grid max-w-2xl grid-cols-3 gap-4 border-t border-white/10 pt-6 md:mt-16">
              <div>
                <dt className="text-[9px] uppercase tracking-[0.22em] text-white/40">Format</dt>
                <dd className="mt-1 font-serif text-base md:text-2xl">1:1 private</dd>
              </div>
              <div>
                <dt className="text-[9px] uppercase tracking-[0.22em] text-white/40">Booking window</dt>
                <dd className="mt-1 font-serif text-base md:text-2xl">6 months</dd>
              </div>
              <div>
                <dt className="text-[9px] uppercase tracking-[0.22em] text-white/40">Consultation fee</dt>
                <dd className="mt-1 font-serif text-base md:text-2xl">₹299 membership credit</dd>
              </div>
            </dl>
          </div>

          <div className="relative min-h-[400px] border-t border-white/10 sm:min-h-[520px] lg:col-span-5 lg:min-h-0 lg:border-l lg:border-t-0">
            <SmartImage
              src={content.global.coachingImage}
              alt="Training session"
              eager
              className="h-auto max-h-[900px] w-full object-contain px-5 pb-44 pt-28"
            />
            <div className="absolute inset-x-0 top-20 flex items-center justify-between p-5 md:top-24 md:p-7">
              <span className="border border-white/25 bg-[#080808]/50 px-3 py-1.5 text-[8px] font-semibold uppercase tracking-[0.26em] text-white/80 backdrop-blur-sm">
                The Training Standard
              </span>
              <span className="border border-white/20 bg-[#080808]/45 px-2 py-1 font-mono text-[9px] tracking-[0.18em] text-white/70 backdrop-blur-sm">
                FK / TR
              </span>
            </div>
            <div className="absolute inset-x-0 bottom-0 p-5 md:p-7">
              <div className="border border-white/15 bg-[#080808]/75 p-4 backdrop-blur-md md:p-5">
                <p className="font-serif text-lg leading-snug md:text-xl">
                  &ldquo;The plan changes as you change. The standard does not.&rdquo;
                </p>
                <p className="mt-2 text-[9px] uppercase tracking-[0.24em] text-white/45">
                  Fit Kaizen &middot; Coaching team
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- Packages */}
      <section id="training-packages" className="scroll-mt-24">
        <div className="mx-auto max-w-[1440px] px-5 py-16 md:px-8 md:py-24 lg:px-10">
          <div className="flex flex-col gap-6 border-b border-white/10 pb-8 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.3em] text-white/40">
                {content.training.packagesEyebrow}
              </p>
              <h2 className="mt-4 max-w-2xl font-serif text-3xl leading-tight tracking-tight md:text-5xl">
                {content.training.packagesHeading}
              </h2>
            </div>
            <p className="max-w-xs text-[11px] leading-relaxed text-white/40">
              {content.training.packagesBody}
            </p>
          </div>

          <div className="mt-8 grid gap-4 lg:grid-cols-3">
            {packages.map((pkg, index) => {
              const selected = pkg.id === selectedPackageId;
              return (
                <article
                  key={pkg.id}
                  className={`group flex flex-col overflow-hidden border transition-colors ${
                    selected
                      ? 'border-white/50 bg-[#0f0f0f]'
                      : pkg.popular
                      ? 'border-white/25 bg-[#0b0b0b]'
                      : 'border-white/10 bg-[#0b0b0b]'
                  }`}
                >
                  <div className="relative aspect-[16/10] overflow-hidden bg-[#111111]">
                    <SmartImage
                      src={pkg.image ?? PACKAGE_IMAGES[pkg.id] ?? ASSET_IMAGES.athleticHero}
                      alt={`${pkg.title} training`}
                      className="h-full w-full object-contain"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#080808]/75 via-transparent to-transparent" />
                    <span className="absolute bottom-4 left-4 font-mono text-[9px] tracking-[0.2em] text-white/70">
                      0{index + 1}
                    </span>
                    {pkg.badge && (
                      <span
                        className={`absolute right-4 top-4 px-2.5 py-1 text-[8px] font-bold uppercase tracking-[0.16em] ${
                          pkg.popular
                            ? 'bg-white text-[#080808]'
                            : 'border border-white/30 bg-[#080808]/60 text-white backdrop-blur-sm'
                        }`}
                      >
                        {pkg.badge}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col p-5 md:p-6">
                    <p className="text-[8px] font-semibold uppercase tracking-[0.22em] text-white/40">
                      {pkg.tagline}
                    </p>
                    <h3 className="mt-2 font-serif text-2xl leading-tight md:text-3xl">{pkg.title}</h3>
                    <p className="mt-3 text-[12px] leading-relaxed text-white/50">{pkg.description}</p>

                    <dl className="mt-5 grid grid-cols-3 gap-px bg-white/10 text-center">
                      <div className="bg-[#0b0b0b] px-1 py-3">
                        <dt className="text-[8px] uppercase tracking-[0.14em] text-white/35">Length</dt>
                        <dd className="mt-1 text-[10px] text-white/80">{pkg.duration}</dd>
                      </div>
                      <div className="bg-[#0b0b0b] px-1 py-3">
                        <dt className="text-[8px] uppercase tracking-[0.14em] text-white/35">Sessions</dt>
                        <dd className="mt-1 text-[10px] text-white/80">{pkg.sessions.replace(' / ', '/')}</dd>
                      </div>
                      <div className="bg-[#0b0b0b] px-1 py-3">
                        <dt className="text-[8px] uppercase tracking-[0.14em] text-white/35">Format</dt>
                        <dd className="mt-1 text-[10px] text-white/80">1:1</dd>
                      </div>
                    </dl>

                    <ul className="mt-5 space-y-2">
                      {pkg.features.map((feature) => (
                        <li key={feature} className="flex items-start gap-2 text-[11px] leading-relaxed text-white/60">
                          <Check className="mt-0.5 h-3 w-3 flex-none text-white/70" />
                          {feature}
                        </li>
                      ))}
                    </ul>

                    <div className="mt-auto pt-7">
                      <p className="text-[9px] uppercase tracking-[0.16em] text-white/35">
                        {pkg.format}
                      </p>
                      <button
                        onClick={() => handleSelectPackage(pkg.id)}
                        className={`mt-3 flex w-full items-center justify-center gap-2 px-5 py-3.5 text-[10px] font-bold uppercase tracking-[0.16em] transition-colors ${
                          selected
                            ? 'bg-white text-[#080808]'
                            : 'border border-white/25 text-white hover:border-white hover:bg-white hover:text-[#080808]'
                        }`}
                      >
                        {selected ? (
                          <>
                            <Check className="h-3.5 w-3.5" /> Package selected
                          </>
                        ) : (
                          <>
                            Select this package
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------- How it works */}
      <section className="border-y border-white/10 bg-[#0b0b0b]">
        <div className="mx-auto grid max-w-[1440px] gap-px bg-white/10 px-5 md:grid-cols-2 md:px-8 lg:grid-cols-4 lg:px-10">
          {[
            ['01', 'Pick a package', 'Choose the level of support that matches where you are right now.'],
            ['02', 'Book a consultation', 'Pick a published slot in an open month and tell us how to reach you.'],
            ['03', 'Confirm your consultation', 'The ₹299 fee is redeemable against your first coaching membership.'],
            ['04', 'Train', 'Your program is built after the call — training, food, and a schedule that holds.'],
          ].map(([index, title, body]) => (
            <div key={index} className="bg-[#080808] px-0 py-7 md:px-7 md:py-9 first:md:pl-0 last:md:pr-0">
              <span className="font-mono text-[9px] tracking-[0.2em] text-white/35">{index}</span>
              <h3 className="mt-5 font-serif text-xl leading-snug md:mt-8 md:text-2xl">{title}</h3>
              <p className="mt-2 text-[11px] leading-relaxed text-white/45">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ----------------------------------------------------- Consultation flow */}
      <section id="training-consultation" className="scroll-mt-24">
        <div className="mx-auto max-w-[1440px] px-5 py-16 md:px-8 md:py-24 lg:px-10">
          {confirmedBooking ? (
            <div id="training-confirmed" className="scroll-mt-28">
              <div className="mx-auto max-w-3xl border border-white/15 bg-[#0b0b0b]">
                <div className="border-b border-white/10 p-6 text-center md:p-10">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-white/25 bg-white/5">
                    <CheckCircle2 className="h-7 w-7 text-white" />
                  </div>
                  <p className="mt-6 text-[9px] font-semibold uppercase tracking-[0.3em] text-white/45">
                    Consultation confirmed
                  </p>
                  <h2 className="mt-3 font-serif text-3xl leading-tight md:text-4xl">
                    You&rsquo;re on the calendar.
                  </h2>
                  <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-white/50">
                    {isDemo
                      ? 'This is a demo booking. It is saved in this browser only, so the admin has not been notified.'
                      : 'The admin has been notified with your details. Watch your phone for a confirmation message before the session.'}
                  </p>
                  {isDemo && (
                    <p className="mx-auto mt-4 max-w-md border border-dashed border-white/25 px-4 py-2 text-[10px] leading-relaxed text-white/50">
                      Demo mode: no payment was collected. Connect Supabase and Razorpay to
                      accept live ₹299 consultation fees and admin notifications.
                    </p>
                  )}
                </div>

                <div className="grid gap-px bg-white/10 sm:grid-cols-2">
                  {[
                    ['Client', confirmedBooking.clientName],
                    ['Phone', confirmedBooking.phone],
                    ['Package', confirmedBooking.packageTitle],
                    [
                      'Deposit',
                      isDemo
                        ? `₹${confirmedBooking.depositAmount} demo · not charged`
                        : `₹${confirmedBooking.depositAmount} paid`,
                    ],
                    ['Date', formatTrainingDate(confirmedBooking.date)],
                    ['Time', formatTrainingTime(confirmedBooking.time)],
                  ].map(([label, value]) => (
                    <div key={label} className="bg-[#080808] p-5 md:p-6">
                      <p className="text-[9px] uppercase tracking-[0.2em] text-white/35">{label}</p>
                      <p className="mt-1.5 text-sm text-white/85">{value}</p>
                    </div>
                  ))}
                </div>

                <div className="border-t border-white/10 p-6 md:p-8">
                  <div className="flex items-start gap-3 border border-white/15 bg-white/[0.03] p-4">
                    <ShieldCheck className="mt-0.5 h-4 w-4 flex-none text-white/70" />
                    <p className="text-[11px] leading-relaxed text-white/55">
                      {CONSULTATION_POLICY}
                    </p>
                  </div>
                  <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                    <button
                      onClick={resetFlow}
                      className="inline-flex items-center justify-center gap-2 bg-white px-6 py-3.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#080808] transition-colors hover:bg-[#d4d4d4]"
                    >
                      Book another consultation
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => onNavigate('coaching')}
                      className="inline-flex items-center justify-center gap-2 border border-white/25 px-6 py-3.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:border-white hover:bg-white/[0.04]"
                    >
                      Explore coaching
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid gap-10 lg:grid-cols-12">
              {/* Left: package + form */}
              <div className="lg:col-span-6">
                <p className="text-[9px] font-semibold uppercase tracking-[0.3em] text-white/40">
                  02 — Consultation
                </p>
                <h2 className="mt-4 max-w-xl font-serif text-3xl leading-tight tracking-tight md:text-5xl">
                  {selectedPackage ? 'Tell us who we are expecting.' : 'Start with a package.'}
                </h2>
                <p className="mt-4 max-w-lg text-sm leading-relaxed text-white/50">
                  {selectedPackage
                    ? 'Your details go straight to the admin with the booking. No account is required.'
                    : 'Choose one of the three programs above and the consultation form will open here.'}
                </p>

                {selectedPackage && (
                  <div className="mt-7 flex items-center justify-between gap-4 border border-white/20 bg-white/[0.03] p-4">
                    <div>
                      <p className="text-[8px] font-semibold uppercase tracking-[0.2em] text-white/35">
                        Selected package
                      </p>
                      <p className="mt-1 font-serif text-xl">{selectedPackage.title}</p>
                      <p className="mt-0.5 text-[10px] text-white/45">
                        {selectedPackage.duration} &middot; {selectedPackage.sessions}
                      </p>
                    </div>
                    <button
                      onClick={() => scrollToId('training-packages')}
                      className="flex-none border-b border-white/30 pb-0.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-white/60 transition-colors hover:border-white hover:text-white"
                    >
                      Change
                    </button>
                  </div>
                )}

                <form onSubmit={handleConfirm} className="mt-7 space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="training-name"
                        className="mb-1.5 block text-[9px] font-semibold uppercase tracking-[0.18em] text-white/45"
                      >
                        Client name
                      </label>
                      <div className="relative">
                        <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
                        <input
                          id="training-name"
                          type="text"
                          required
                          autoComplete="name"
                          value={clientName}
                          onChange={(event) => setClientName(event.target.value)}
                          placeholder="Full name"
                          className="w-full border border-white/15 bg-[#080808] py-3.5 pl-10 pr-4 text-sm text-white placeholder:text-white/25 focus:border-white focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="training-phone"
                        className="mb-1.5 block text-[9px] font-semibold uppercase tracking-[0.18em] text-white/45"
                      >
                        Phone number
                      </label>
                      <div className="relative">
                        <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
                        <input
                          id="training-phone"
                          type="tel"
                          required
                          inputMode="tel"
                          autoComplete="tel"
                          value={phone}
                          onChange={(event) => setPhone(event.target.value)}
                          placeholder="+91 98765 43210"
                          className="w-full border border-white/15 bg-[#080808] py-3.5 pl-10 pr-4 text-sm text-white placeholder:text-white/25 focus:border-white focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="border border-white/10 bg-[#0b0b0b] p-4">
                    <div className="flex items-start gap-3">
                      <CreditCard className="mt-0.5 h-4 w-4 flex-none text-white/60" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/70">
                          Consultation fee due today
                        </p>
                        <p className="mt-1 font-serif text-3xl">₹{TRAINING_DEPOSIT}</p>
                        <p className="mt-1 text-sm leading-relaxed text-white/65">{CONSULTATION_POLICY}</p>
                      </div>
                    </div>
                  </div>

                  <label className="flex cursor-pointer items-start gap-3 border border-white/10 p-4">
                    <input
                      type="checkbox"
                      checked={acceptedPolicy}
                      onChange={(event) => setAcceptedPolicy(event.target.checked)}
                      className="mt-0.5 h-4 w-4 flex-none accent-white"
                    />
                    <span className="text-[11px] leading-relaxed text-white/55">
                      I understand and accept the consultation policy above, including the membership credit and cancellation terms.
                    </span>
                  </label>

                  {error && (
                    <div className="flex items-start gap-2 border border-white/25 bg-white/[0.05] px-4 py-3 text-[11px] leading-relaxed text-white/75">
                      <XCircle className="mt-0.5 h-4 w-4 flex-none" />
                      {error}
                    </div>
                  )}
                  {paymentMessage && (
                    <div className="flex items-start gap-2 border border-white/15 px-4 py-3 text-[11px] leading-relaxed text-white/55">
                      <Info className="mt-0.5 h-4 w-4 flex-none" />
                      {paymentMessage}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={!selectedPackage || isPaying || !selectedDate || !selectedTime}
                    aria-busy={isPaying}
                    className="flex w-full items-center justify-center gap-2 bg-white px-6 py-4 text-[10px] font-bold uppercase tracking-[0.18em] text-[#080808] transition-colors hover:bg-[#d4d4d4] disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    {isPaying ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Processing…
                      </>
                    ) : isDemo ? (
                      <>
                        Confirm demo booking &middot; no charge
                        <ArrowUpRight className="h-4 w-4" />
                      </>
                    ) : (
                      <>
                        Pay ₹{TRAINING_DEPOSIT} &amp; confirm
                        <ArrowUpRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                  {!selectedPackage && (
                    <p className="text-center text-[10px] uppercase tracking-[0.14em] text-white/30">
                      Select a package above to continue
                    </p>
                  )}
                </form>
              </div>

              {/* Right: box calendar */}
              <div className="min-w-0 lg:col-span-6">
                <TrainingCalendar
                  month={visibleMonth}
                  onMonthChange={handleMonthChange}
                  eyebrow={content.training.calendar.eyebrow}
                  title={content.training.calendar.heading}
                  isLoading={slotsLoading}
                  canGoPrev={visibleMonth.getTime() > firstMonth.getTime()}
                  canGoNext={visibleMonth.getTime() < lastMonth.getTime()}
                  minWidthClass="min-w-[640px]"
                  renderDay={(day) => {
                    const available = datesWithAvailability.has(day.date) && !day.isPast;
                    const active = selectedDate === day.date;
                    const adjacent = !day.inMonth;
                    const count = openSlots.filter((slot) => slot.date === day.date).length;
                    return (
                      <button
                        type="button"
                        disabled={!adjacent && !available}
                        onClick={() => {
                          if (adjacent) {
                            handleMonthChange(monthStart(new Date(`${day.date}T12:00:00`)));
                            return;
                          }
                          if (!available) return;
                          setSelectedDate(day.date);
                          setSelectedTime('');
                        }}
                        aria-pressed={active}
                        aria-label={`${day.weekday} ${day.month} ${day.day}${
                          available ? `, ${count} open` : ', unavailable'
                        }`}
                        className={`flex h-full min-h-[82px] w-full flex-col border p-1 text-left transition-colors md:min-h-[104px] md:p-1.5 ${
                          active
                            ? 'border-white bg-white text-[#080808]'
                            : adjacent
                            ? 'cursor-pointer border-transparent text-white/15 hover:border-white/20 hover:text-white/40'
                            : available
                            ? 'border-white/15 text-white hover:border-white/50 hover:bg-white/[0.04]'
                            : 'cursor-not-allowed border-transparent text-white/25'
                        }`}
                      >
                        <span className="flex w-full items-center justify-between gap-1">
                          <span
                            className={`text-[7px] font-semibold uppercase tracking-[0.12em] ${
                              active ? 'text-[#080808]/55' : 'opacity-70'
                            }`}
                          >
                            {day.weekday}
                          </span>
                          {day.isToday && (
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                active ? 'bg-[#080808]' : 'bg-white/60'
                              }`}
                              aria-label="Today"
                            />
                          )}
                        </span>
                        <span className="mt-1 font-serif text-xl leading-none md:text-2xl">
                          {day.day}
                        </span>
                        <span
                          className={`mt-auto pt-2 text-[7px] uppercase tracking-[0.1em] ${
                            active ? 'text-[#080808]/55' : 'opacity-55'
                          }`}
                        >
                          {available ? `${count} open` : adjacent ? day.month : day.month}
                        </span>
                      </button>
                    );
                  }}
                  footer={
                    <div className="p-5 md:p-6">
                      {slotsError ? (
                        <div className="pb-2 text-center">
                          <p className="text-sm text-white/60">{slotsError}</p>
                          <button
                            onClick={() => void loadSlots()}
                            className="mt-4 border border-white/25 px-4 py-2 text-[9px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:border-white hover:bg-white hover:text-[#080808]"
                          >
                            Retry
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-2">
                            <Clock3 className="h-4 w-4 text-white/45" />
                            <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-white/45">
                              {selectedDate
                                ? `Times on ${formatTrainingDate(selectedDate)}`
                                : 'Select an open date'}
                            </p>
                          </div>

                          {selectedDate && slotsLoading ? (
                            <div
                              className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4"
                              aria-busy="true"
                            >
                              <LoadingLabel label="Loading available times" />
                              {Array.from({ length: 4 }).map((_, index) => (
                                <Skeleton key={index} className="h-11 w-full" />
                              ))}
                            </div>
                          ) : selectedDate && timesForDate.length > 0 ? (
                            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                              {timesForDate.map((slot) => {
                                const active = selectedTime === slot.time;
                                return (
                                  <button
                                    key={slot.id}
                                    type="button"
                                    onClick={() => setSelectedTime(slot.time)}
                                    aria-pressed={active}
                                    className={`border px-2 py-3 text-[10px] font-semibold uppercase tracking-[0.08em] transition-colors ${
                                      active
                                        ? 'border-white bg-white text-[#080808]'
                                        : 'border-white/20 text-white/70 hover:border-white/60 hover:text-white'
                                    }`}
                                  >
                                    {formatTrainingTime(slot.time)}
                                  </button>
                                );
                              })}
                            </div>
                          ) : selectedDate ? (
                            <p className="mt-3 text-[11px] text-white/40">
                              No open times remain on this date. Choose another box.
                            </p>
                          ) : (
                            <p className="mt-3 max-w-sm text-[11px] leading-relaxed text-white/40">
                              {content.training.calendar.noSlotsBody}{' '}
                              <a
                                href={content.contact.instagram}
                                target="_blank"
                                rel="noreferrer"
                                className="border-b border-white/30 text-white/70 hover:text-white"
                              >
                                {content.contact.instagramHandle}
                              </a>
                              .
                            </p>
                          )}

                          <div className="mt-6 flex items-start gap-2.5 border border-white/10 bg-white/[0.02] p-3.5">
                            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 flex-none text-white/50" />
                            <p className="text-[10px] leading-relaxed text-white/40">
                              {content.training.calendar.policyNote}
                            </p>
                          </div>
                        </>
                      )}
                    </div>
                  }
                />
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ------------------------------------------------------------- Deposit */}
      <section id="training-deposit-policy" className="scroll-mt-24 border-y border-white/10 bg-[#0b0b0b]">
        <div className="mx-auto grid max-w-[1440px] gap-10 px-5 py-16 md:px-8 md:py-24 lg:grid-cols-12 lg:px-10">
          <div className="lg:col-span-5">
            <p className="text-[9px] font-semibold uppercase tracking-[0.3em] text-white/40">
              {content.training.depositTitle}
            </p>
            <h2 className="mt-4 max-w-md font-serif text-3xl leading-tight tracking-tight md:text-5xl">
              One call. A clear starting point.
            </h2>
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-white/50">
              {content.training.depositNote}
            </p>
          </div>

          <div className="grid gap-px overflow-hidden border border-white/10 bg-white/10 sm:grid-cols-3 lg:col-span-7">
            {[
              ['Attend', 'Membership credit', 'Apply the ₹299 fee to your first coaching membership through your coach.'],
              ['Cancel', 'Non-refundable', 'Cancelling releases the slot but the fee is not returned.'],
              ['No-show', 'Non-refundable', 'A missed call is treated the same as a cancellation.'],
            ].map(([title, status, body], index) => (
              <div key={title} className="bg-[#080808] p-6 md:p-7">
                <span className="font-mono text-[9px] tracking-[0.2em] text-white/30">0{index + 1}</span>
                <h3 className="mt-6 font-serif text-2xl">{title}</h3>
                <p className={`mt-1 text-[9px] font-semibold uppercase tracking-[0.16em] ${
                  status === 'Membership credit' ? 'text-white' : 'text-white/45'
                }`}>
                  {status}
                </p>
                <p className="mt-3 text-[11px] leading-relaxed text-white/45">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ Final CTA */}
      <section className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-8 px-5 py-16 md:flex-row md:items-center md:px-8 md:py-20 lg:px-10">
        <div>
          <p className="text-[9px] font-semibold uppercase tracking-[0.3em] text-white/40">
            Ready when you are
          </p>
          <h2 className="mt-4 max-w-2xl font-serif text-3xl leading-tight tracking-tight md:text-5xl">
            One consultation is enough to know if this fits.
          </h2>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            onClick={() => scrollToId('training-packages')}
            className="inline-flex items-center justify-center gap-3 bg-white px-7 py-4 text-[10px] font-bold uppercase tracking-[0.18em] text-[#080808] transition-colors hover:bg-[#d4d4d4]"
          >
            Choose a package
            <ArrowUpRight className="h-4 w-4" />
          </button>
          <button
            onClick={() => onNavigate('clients')}
            className="inline-flex items-center justify-center gap-3 border border-white/25 px-7 py-4 text-[10px] font-bold uppercase tracking-[0.18em] text-white transition-colors hover:border-white hover:bg-white/[0.04]"
          >
            See client results
            <Sparkles className="h-4 w-4" />
          </button>
        </div>
      </section>
    </div>
  );
}
