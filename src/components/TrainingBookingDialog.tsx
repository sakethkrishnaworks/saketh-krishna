'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock3,
  CreditCard,
  Info,
  Loader2,
  Mail,
  Phone,
  ShieldCheck,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { ActiveTab, TrainingBooking, TrainingPackage, TrainingSlot } from '../types';
import {
  CONSULTATION_POLICY,

  TRAINING_UPDATED_EVENT,
  addDemoBooking,
  formatTrainingDate,
  formatTrainingTime,
  getDemoSlots,
  isTrainingSlotPast,
  isValidEmail,
  isValidTrainingPhone,
  monthGridDates,
  monthGridRange,
  monthStart,
  normalizeTrainingBooking,
  normalizeCoachId,
  shiftMonth,
  upsertDemoSlot,
} from '../lib/training';
import { authedFetch } from '../lib/api';
import { fetchTrainingAvailability } from '../lib/trainingAvailability';
import { consultationTitle, serviceNames, type ServiceId } from '../lib/sakethServices';
import { useSiteContent } from './SiteContentProvider';
import BrandMark from './BrandMark';
import TrainingCalendar from './TrainingCalendar';
import { LoadingLabel, Skeleton } from './Skeleton';

type BookingStep = 'details' | 'payment' | 'confirmed';

interface TrainingBookingDialogProps {
  serviceInterests?: ServiceId[];
  trainingPackage: TrainingPackage;
  /** A slot picked from the consultation calendar, preselected in the dialog. */
  initialSlot?: Pick<TrainingSlot, 'date' | 'time'> | null;
  userName?: string;
  userEmail?: string;
  isDemo: boolean;
  onClose: () => void;
  onChangePackage: () => void;
  onNavigate: (tab: ActiveTab) => void;
}

const BOOKING_STEPS = [
  { id: 'program', label: 'Program', shortLabel: 'Program' },
  { id: 'details', label: 'Details & time', shortLabel: 'Details' },
  { id: 'payment', label: 'Payment', shortLabel: 'Payment' },
] as const;

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function TrainingBookingDialog({
  trainingPackage,
  serviceInterests = [],
  initialSlot,
  userName,
  userEmail,
  isDemo,
  onClose,
  onChangePackage,
  onNavigate,
}: TrainingBookingDialogProps) {
  const { content } = useSiteContent();
  const coachId = normalizeCoachId(trainingPackage.coachId, 'akash');
  const isSaketh = coachId === 'saketh';
  const bookingTitle = consultationTitle(trainingPackage.title, serviceInterests, content.pages.Consultation);
  const backLabel = isSaketh ? 'Back to Saketh' : 'Back to packages';
  const [mounted, setMounted] = useState(false);
  const [step, setStep] = useState<BookingStep>('details');
  const [slots, setSlots] = useState<TrainingSlot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(true);
  const [slotsError, setSlotsError] = useState('');
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const selected = initialSlot?.date.split('-').map(Number);
    if (selected?.length === 3 && selected.every(Number.isFinite)) {
      const [year, month] = selected;
      return new Date(year, month - 1, 1, 12, 0, 0, 0);
    }
    return monthStart(new Date());
  });
  const [selectedDate, setSelectedDate] = useState(initialSlot?.date ?? '');
  const [selectedTime, setSelectedTime] = useState(initialSlot?.time ?? '');
  const [clientName, setClientName] = useState(userName ?? '');
  const [email, setEmail] = useState(userEmail ?? '');
  const [phone, setPhone] = useState('');
  const [acceptedFee, setAcceptedFee] = useState<number | null>(null);
  const acceptedPolicy = acceptedFee === content.consultationFee;
  const [isPaying, setIsPaying] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState('');
  const [error, setError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState<TrainingBooking | null>(null);

  const availabilityRequest = useRef<AbortController | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isFirstStep = useRef(true);
  const titleId = useId();
  const detailsFormId = useId();
  const paymentFormId = useId();

  const calendarDays = useMemo(() => monthGridDates(visibleMonth), [visibleMonth]);
  const firstMonth = useMemo(() => monthStart(new Date()), []);
  const lastMonth = useMemo(() => shiftMonth(firstMonth, 5), [firstMonth]);

  const currentStepIndex = step === 'details' ? 1 : 2;
  const stepTitle =
    step === 'details'
      ? 'Book your consultation'
      : step === 'payment'
      ? 'Review and pay'
      : 'Consultation confirmed';

  useEffect(() => {
    setMounted(true);
  }, []);

  // Lock the page, move focus into the dialog, and return it on close.
  useEffect(() => {
    if (!mounted) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [mounted]);

  // Each step starts at the top and announces its new heading.
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
    if (isFirstStep.current) {
      isFirstStep.current = false;
      return;
    }
    const timer = window.setTimeout(() => headingRef.current?.focus({ preventScroll: true }), 30);
    return () => window.clearTimeout(timer);
  }, [step]);

  // When Razorpay closes, focus can be left on the page body. Bring it back to
  // the dialog so Escape, Tab and screen readers keep working.
  const wasPaying = useRef(false);
  useEffect(() => {
    if (wasPaying.current && !isPaying) {
      headingRef.current?.focus({ preventScroll: true });
    }
    wasPaying.current = isPaying;
  }, [isPaying]);

  // Escape works even if focus escaped the panel (for example after Razorpay).
  useEffect(() => {
    if (!mounted) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || isPaying) return;
      onClose();
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [mounted, isPaying, onClose]);

  // Keep keyboard focus inside the booking dialog while checkout is closed.
  useEffect(() => {
    if (!mounted || isPaying) return;
    const keepFocus = (event: FocusEvent) => {
      const panel = panelRef.current;
      if (!panel) return;
      if (!(event.target instanceof Node) || !panel.contains(event.target)) {
        closeRef.current?.focus({ preventScroll: true });
      }
    };
    document.addEventListener('focusin', keepFocus);
    return () => document.removeEventListener('focusin', keepFocus);
  }, [mounted, isPaying]);

  // Keep the identity fields prefilled if auth resolves after the dialog opens.
  useEffect(() => {
    if (!clientName && userName) setClientName(userName);
  }, [clientName, userName]);
  useEffect(() => {
    if (!email && userEmail) setEmail(userEmail);
  }, [email, userEmail]);

  const loadSlots = useCallback(async () => {
    availabilityRequest.current?.abort();
    const controller = new AbortController();
    availabilityRequest.current = controller;

    if (isDemo) {
      setSlots(
        getDemoSlots().filter(
          (slot) => normalizeCoachId(slot.coachId) === coachId
        )
      );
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
      const available = await fetchTrainingAvailability(
        range.start,
        range.end,
        controller.signal,
        coachId
      );
      if (!controller.signal.aborted) setSlots(available);
    } catch (loadError) {
      if (controller.signal.aborted) return;
      setSlots([]);
      setSlotsError(
        loadError instanceof Error
          ? loadError.message
          : 'Consultation availability could not be loaded. Please retry.'
      );
    } finally {
      if (!controller.signal.aborted) setSlotsLoading(false);
    }
  }, [coachId, isDemo, visibleMonth]);

  useEffect(() => {
    void loadSlots();

    const handleUpdate = () => {
      if (isDemo) {
        setSlots(
          getDemoSlots().filter(
            (slot) => normalizeCoachId(slot.coachId) === coachId
          )
        );
      } else {
        void loadSlots();
      }
    };
    const handleFocus = () => void loadSlots();

    window.addEventListener(TRAINING_UPDATED_EVENT, handleUpdate);
    window.addEventListener('focus', handleFocus);
    return () => {
      window.removeEventListener(TRAINING_UPDATED_EVENT, handleUpdate);
      window.removeEventListener('focus', handleFocus);
      availabilityRequest.current?.abort();
    };
  }, [coachId, isDemo, loadSlots]);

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

  const datesWithAvailability = useMemo(
    () => new Set(openSlots.map((slot) => slot.date)),
    [openSlots]
  );

  const timesForDate = useMemo(
    () =>
      openSlots
        .filter((slot) => slot.date === selectedDate)
        .sort((a, b) => a.time.localeCompare(b.time)),
    [openSlots, selectedDate]
  );

  // Select the first published date in the visible month, and keep the time valid.
  // Wait for slots before validating so a prefilled calendar slot is not wiped
  // during the first render while availability is still loading.
  useEffect(() => {
    if (slotsLoading) return;
    const selectedIsVisible = calendarDays.some(
      (day) => day.inMonth && day.date === selectedDate
    );
    if (selectedDate && selectedIsVisible && datesWithAvailability.has(selectedDate)) return;
    const first = calendarDays.find(
      (day) => day.inMonth && datesWithAvailability.has(day.date) && !day.isPast
    );
    setSelectedDate(first?.date ?? '');
    setSelectedTime('');
  }, [calendarDays, datesWithAvailability, selectedDate, slotsLoading]);

  useEffect(() => {
    if (slotsLoading || !selectedTime) return;
    if (!timesForDate.some((slot) => slot.time === selectedTime)) setSelectedTime('');
  }, [selectedTime, timesForDate, slotsLoading]);

  const handleMonthChange = (next: Date) => {
    setVisibleMonth(next);
    setSelectedDate('');
    setSelectedTime('');
  };

  const handleContinue = (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setPaymentMessage('');

    if (clientName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!isValidTrainingPhone(phone)) {
      setError('Please enter a valid phone number with 10–15 digits.');
      return;
    }
    if (!isValidEmail(email.trim())) {
      setError('Please enter a valid email address for your confirmation and meeting link.');
      return;
    }
    if (!selectedDate || !selectedTime) {
      setError('Please choose an available consultation date and time.');
      return;
    }

    setStep('payment');
  };

  const releasePendingBooking = async (bookingId: string) => {
    try {
      await authedFetch('/api/training/release', {
        method: 'POST',
        body: JSON.stringify({ bookingId }),
      });
    } catch (releaseError) {
      console.error('Could not release pending training slot:', releaseError);
    }
  };

  const handlePay = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setPaymentMessage('');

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
    if (!isValidEmail(email.trim())) {
      setError('Please enter a valid email address for your confirmation and meeting link.');
      return;
    }
    if (!acceptedPolicy) {
      setError('Please acknowledge the consultation policy before continuing.');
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
        coachId,
        packageId: trainingPackage.id,
        packageTitle: bookingTitle,
        clientName: clientName.trim(),
        phone: phone.trim(),
        clientEmail: email.trim().toLowerCase(),
        date: selectedDate,
        time: selectedTime,
        depositAmount: content.consultationFee,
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
      setSlots(
        getDemoSlots().filter(
          (slot) => normalizeCoachId(slot.coachId) === coachId
        )
      );
      setConfirmedBooking(demoBooking);
      setStep('confirmed');
      setIsPaying(false);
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
          serviceInterests,
          expectedFee: content.consultationFee,
          packageId: trainingPackage.id,
          coachId,
          name: clientName.trim(),
          phone: phone.trim(),
          email: email.trim().toLowerCase(),
          date: selectedDate,
          time: selectedTime,
        }),
      });
      const order = await createResponse.json();
      if (!createResponse.ok || !order.order_id || !order.booking_id) {
        throw new Error(order.error || 'Could not start the consultation payment. Please try again.');
      }

      await new Promise<void>((resolve, reject) => {
        let verifying = false;
        let settled = false;

        const finish = () => {
          if (settled) return;
          settled = true;
          resolve();
        };

        const options = {
          key: order.key_id,
          amount: order.amount,
          currency: order.currency,
          order_id: order.order_id,
          name: 'Fit Kaizen',
          description: `${trainingPackage.title} consultation fee`,
          prefill: { name: clientName.trim(), contact: phone.trim(), email: email.trim().toLowerCase() },
          theme: { color: '#080808' },
          handler: async (response: {
            razorpay_payment_id: string;
            razorpay_order_id: string;
            razorpay_signature: string;
          }) => {
            verifying = true;
            setError('');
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
                  slot.date === booking.date &&
                  slot.time === booking.time &&
                  normalizeCoachId(slot.coachId) === normalizeCoachId(booking.coachId)
                    ? { ...slot, status: 'booked' }
                    : slot
                )
              );
              setStep('confirmed');
              finish();
            } catch (verifyError) {
              reject(verifyError);
            }
          },
          modal: {
            ondismiss: () => {
              if (settled || verifying) return;
              void releasePendingBooking(order.booking_id);
              setPaymentMessage('Payment cancelled. Your consultation slot was released.');
              finish();
            },
          },
        };

        const razorpay = new window.Razorpay(options);
        razorpay.on('payment.failed', (failure) => {
          // Checkout can retry on the same order. Keep the reservation until dismissal.
          if (!verifying) setError(failure.error?.description || 'Payment failed. Please try another method.');
        });
        razorpay.open();
      });
    } catch (paymentError) {
      setError(
        paymentError instanceof Error
          ? paymentError.message
          : 'The consultation payment could not be completed.'
      );
    } finally {
      setIsPaying(false);
    }
  };

  const resetForAnother = () => {
    setConfirmedBooking(null);
    setStep('details');
    setSelectedDate('');
    setSelectedTime('');
    setAcceptedFee(null);
    setError('');
    setPaymentMessage('');
    void loadSlots();
  };

  const handlePanelKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      if (!isPaying) onClose();
      return;
    }
    if (event.key !== 'Tab') return;

    const panel = panelRef.current;
    if (!panel) return;
    const focusable = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (element) => element.getClientRects().length > 0
    );
    if (!focusable.length) {
      event.preventDefault();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;

    if (event.shiftKey) {
      if (active === first || !panel.contains(active)) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last || !panel.contains(active)) {
      event.preventDefault();
      first.focus();
    }
  };

  if (!mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[150] flex items-end justify-center bg-black/80 backdrop-blur-sm md:items-center md:p-6"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isPaying) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={handlePanelKeyDown}
        className="relative flex h-[100dvh] max-h-[100dvh] w-full max-w-none flex-col overflow-hidden bg-[#080808] text-white shadow-2xl md:h-auto md:max-h-[92dvh] md:max-w-[1280px] md:border md:border-white/15"
      >
        {/* ------------------------------------------------------------- Header */}
        <div className="flex flex-none items-start justify-between gap-4 border-b border-white/10 bg-[#0b0b0b] px-5 pb-4 pt-5 md:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <BrandMark size={38} />
            <div className="min-w-0">
              <p className="text-[13px] font-semibold uppercase tracking-[0.04em] text-white/80">
                Fit Kaizen
                <span className="max-[379px]:hidden"> · 1:1 consultation</span>
              </p>
              <h2
                ref={headingRef}
                id={titleId}
                tabIndex={-1}
                className="mt-1 font-serif text-lg leading-tight outline-none sm:text-xl md:text-2xl"
              >
                {stepTitle}
              </h2>
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            disabled={isPaying}
            aria-label="Close booking"
            className="flex h-10 w-10 flex-none items-center justify-center border border-white/20 text-white/70 transition-colors hover:border-white hover:bg-white hover:text-[#080808] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* ------------------------------------------------------------- Stepper */}
        <ol
          aria-label="Booking progress"
          className="flex flex-none items-center gap-2 overflow-x-auto border-b border-white/10 bg-[#080808] px-5 py-3 md:gap-3 md:px-7"
        >
          {BOOKING_STEPS.map((bookingStep, index) => {
            const done = step === 'confirmed' || index < currentStepIndex;
            const active = step !== 'confirmed' && index === currentStepIndex;
            return (
              <li key={bookingStep.id} className="flex flex-none items-center gap-2 md:gap-3">
                <span
                  aria-current={active ? 'step' : undefined}
                  className={`flex h-5 w-5 flex-none items-center justify-center border text-[13px] font-semibold ${
                    done
                      ? 'border-white bg-white text-[#080808]'
                      : active
                      ? 'border-white text-white'
                      : 'border-white/20 text-white/80'
                  }`}
                >
                  {done ? <Check className="h-3 w-3" aria-hidden="true" /> : index + 1}
                </span>
                <span
                  className={`text-[13px] font-semibold uppercase tracking-[0.04em] max-[359px]:tracking-[0.04em] ${
                    active ? 'text-white' : done ? 'text-white/80' : 'text-white/80'
                  }`}
                >
                  <span className="min-[360px]:hidden">{isSaketh && index === 0 ? 'Call' : bookingStep.shortLabel}</span>
                  <span className="max-[359px]:hidden">{isSaketh && index === 0 ? 'Consultation' : bookingStep.label}</span>
                  {done && <span className="sr-only"> completed</span>}
                </span>
                {index < BOOKING_STEPS.length - 1 && (
                  <span className="h-px w-4 bg-white/15 md:w-8" aria-hidden="true" />
                )}
              </li>
            );
          })}
        </ol>

        {/* ---------------------------------------------------------------- Body */}
        <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {step === 'details' && (
            <div className="p-5 md:p-7">
              <div className="grid gap-8 md:grid-cols-12 md:gap-8 lg:gap-10">
                <div className="min-w-0 md:col-span-5">
                  <div className="flex items-start justify-between gap-4 border border-white/15 bg-white/[0.03] p-5">
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold uppercase tracking-[0.04em] text-white/80">
                        {isSaketh ? 'Selected consultation' : 'Selected program'}
                      </p>
                      <h3 className="mt-1.5 font-serif text-2xl leading-tight">
                        {trainingPackage.title}
                      </h3>
                      {serviceInterests.length > 0 && (
                        <ul className="my-3 space-y-1 text-sm text-orange-200" aria-label="Selected services">
                          {serviceNames(serviceInterests, content.pages.Consultation).map((label, i) => (
                            <li key={serviceInterests[i]} className="flex items-start gap-2">
                              <Check size={15} className="mt-0.5 shrink-0" />{label}
                            </li>
                          ))}
                        </ul>
                      )}
                      <p className="mt-1 text-sm text-white/80">
                        {trainingPackage.duration} &middot; {trainingPackage.sessions}
                      </p>
                      <p className="mt-0.5 text-sm text-white/80">{trainingPackage.format}</p>
                    </div>
                    <button
                      type="button"
                      onClick={onChangePackage}
                      className="flex-none border-b border-white/30 pb-0.5 text-[13px] font-semibold uppercase tracking-[0.04em] text-white/80 transition-colors hover:border-white hover:text-white"
                    >
                      Change
                    </button>
                  </div>

                  <form id={detailsFormId} onSubmit={handleContinue} className="mt-6">
                    <h3 className="text-[13px] font-semibold uppercase tracking-[0.04em] text-white/80">
                      Your details
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-white/80">
                      No account required. These details go to the coaching team with your booking.
                    </p>

                    <div className="mt-4 space-y-4">
                      <div>
                        <label
                          htmlFor="training-booking-name"
                          className="mb-1.5 block text-[13px] font-semibold uppercase tracking-[0.04em] text-white/80"
                        >
                          Client name
                        </label>
                        <div className="relative">
                          <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/80" />
                          <input
                            id="training-booking-name"
                            type="text"
                            required
                            autoComplete="name"
                            value={clientName}
                            onChange={(event) => setClientName(event.target.value)}
                            placeholder="Full name"
                            className="w-full border border-white/15 bg-[#080808] py-3.5 pl-10 pr-4 text-base text-white placeholder:text-white/80 focus:border-white focus:outline-none"
                          />
                        </div>
                      </div>
                      <div>
                        <label
                          htmlFor="training-booking-phone"
                          className="mb-1.5 block text-[13px] font-semibold uppercase tracking-[0.04em] text-white/80"
                        >
                          Phone number
                        </label>
                        <div className="relative">
                          <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/80" />
                          <input
                            id="training-booking-phone"
                            type="tel"
                            required
                            inputMode="tel"
                            autoComplete="tel"
                            value={phone}
                            onChange={(event) => setPhone(event.target.value)}
                            placeholder="+91 98765 43210"
                            className="w-full border border-white/15 bg-[#080808] py-3.5 pl-10 pr-4 text-base text-white placeholder:text-white/80 focus:border-white focus:outline-none"
                          />
                        </div>
                      </div>
                      <div>
                        <label
                          htmlFor="training-booking-email"
                          className="mb-1.5 block text-[13px] font-semibold uppercase tracking-[0.04em] text-white/80"
                        >
                          Email
                        </label>
                        <div className="relative">
                          <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/80" />
                          <input
                            id="training-booking-email"
                            type="email"
                            required
                            inputMode="email"
                            autoComplete="email"
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            placeholder="you@example.com"
                            className="w-full border border-white/15 bg-[#080808] py-3.5 pl-10 pr-4 text-base text-white placeholder:text-white/80 focus:border-white focus:outline-none"
                          />
                        </div>
                        <p className="mt-1.5 text-sm leading-relaxed text-white/80">
                          Your confirmation and meeting link are sent here.
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 border border-white/10 bg-[#0b0b0b] p-4">
                      <div className="flex items-center gap-2">
                        <Clock3 className="h-4 w-4 text-white/80" />
                        <p className="text-[13px] font-semibold uppercase tracking-[0.04em] text-white/80">
                          Selected time
                        </p>
                      </div>
                      {selectedDate && selectedTime ? (
                        <p className="mt-2 font-serif text-lg leading-snug">
                          {formatTrainingDate(selectedDate)} &middot;{' '}
                          {formatTrainingTime(selectedTime)}
                        </p>
                      ) : (
                        <p className="mt-2 text-sm leading-relaxed text-white/80">
                          Pick an open date and time from the calendar.
                        </p>
                      )}
                    </div>

                    {error && (
                      <div
                        role="alert"
                        className="mt-4 flex items-start gap-2 border border-white/25 bg-white/[0.05] px-4 py-3 text-sm leading-relaxed text-white/75"
                      >
                        <XCircle className="mt-0.5 h-4 w-4 flex-none" />
                        {error}
                      </div>
                    )}
                  </form>

                  <div className="mt-5 border border-white/10 bg-white/[0.02] p-4">
                    <div className="flex items-baseline justify-between gap-4">
                      <p className="text-[13px] font-semibold uppercase tracking-[0.04em] text-white/80">
                        Consultation fee
                      </p>
                      <p className="font-serif text-2xl">₹{content.consultationFee}</p>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-white/80">
                      Redeemable in full against your first coaching membership. This is a
                      membership credit, not a cash refund.
                    </p>
                  </div>
                </div>

                <div className="min-w-0 md:col-span-7">
                  <TrainingCalendar
                    hint="Numbers below dates show open times"
                    month={visibleMonth}
                    onMonthChange={handleMonthChange}
                    eyebrow={content.training.calendar.eyebrow}
                    title={content.training.calendar.heading}
                    isLoading={slotsLoading}
                    canGoPrev={visibleMonth.getTime() > firstMonth.getTime()}
                    canGoNext={visibleMonth.getTime() < lastMonth.getTime()}
                    minWidthClass="booking-month min-w-0"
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
                              ? 'cursor-pointer border-transparent text-white/60 hover:border-white/20 hover:text-white/80'
                              : available
                              ? 'border-white/15 text-white hover:border-white/50 hover:bg-white/[0.04]'
                              : 'cursor-not-allowed border-transparent text-white/80'
                          }`}
                        >
                          <span className="booking-day-name flex w-full items-center justify-between gap-1">
                            <span
                              className={`text-xs font-semibold uppercase tracking-[0.04em] ${
                                active ? 'text-[#080808]/85' : 'opacity-90'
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
                            className={`mt-auto pt-2 text-xs uppercase tracking-[0.04em] ${
                              active ? 'text-[#080808]/85' : 'opacity-90'
                            }`}
                          >
                            {available ? <>{count}<span className="booking-open-label"> open</span></> : <span className="booking-open-label">{day.month}</span>}
                          </span>
                        </button>
                      );
                    }}
                    footer={
                      <div className="p-5 md:p-6">
                        {slotsError ? (
                          <div className="pb-2 text-center">
                            <p className="text-sm text-white/80">{slotsError}</p>
                            <button
                              type="button"
                              onClick={() => void loadSlots()}
                              className="mt-4 border border-white/25 px-4 py-2 text-[13px] font-bold uppercase tracking-[0.04em] text-white transition-colors hover:border-white hover:bg-white hover:text-[#080808]"
                            >
                              Retry
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-start gap-2.5 border border-white/10 bg-white/[0.02] p-3.5">
                            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 flex-none text-white/80" />
                            <p className="text-sm leading-relaxed text-white/80">
                              {content.training.calendar.policyNote}
                            </p>
                          </div>
                        )}
                      </div>
                    }
                  />
                </div>
              </div>
            </div>
          )}

          {step === 'payment' && (
            <div className="p-5 md:p-7">
              <form id={paymentFormId} onSubmit={handlePay}>
                <div className="grid gap-8 md:grid-cols-12 md:gap-8 lg:gap-10">
                  <div className="min-w-0 md:col-span-7">
                    <div className="flex items-end justify-between gap-4">
                      <div>
                        <p className="text-[13px] font-semibold uppercase tracking-[0.04em] text-white/80">
                          Review
                        </p>
                        <h3 className="mt-2 font-serif text-2xl leading-tight md:text-3xl">
                          Your booking
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setError('');
                          setPaymentMessage('');
                          setStep('details');
                        }}
                        className="flex-none border-b border-white/30 pb-0.5 text-[13px] font-semibold uppercase tracking-[0.04em] text-white/80 transition-colors hover:border-white hover:text-white"
                      >
                        Edit
                      </button>
                    </div>

                    <dl className="mt-5 divide-y divide-white/10 border border-white/10">
                      <div className="flex items-start justify-between gap-4 bg-[#0b0b0b] px-4 py-3.5">
                        <dt className="text-[13px] font-semibold uppercase tracking-[0.04em] text-white/80">
                          {isSaketh ? 'Consultation' : 'Program'}
                        </dt>
                        <dd className="text-right">
                          <p className="text-sm text-white/85">{bookingTitle}</p>
                          <p className="mt-0.5 text-sm text-white/80">
                            {trainingPackage.duration} &middot; {trainingPackage.sessions}
                          </p>
                        </dd>
                      </div>
                      <div className="flex items-start justify-between gap-4 bg-[#0b0b0b] px-4 py-3.5">
                        <dt className="text-[13px] font-semibold uppercase tracking-[0.04em] text-white/80">
                          Client
                        </dt>
                        <dd className="text-right">
                          <p className="text-sm text-white/85">{clientName.trim()}</p>
                          <p className="mt-0.5 text-sm text-white/80">{phone.trim()}</p>
                          <p className="mt-0.5 break-all text-sm text-white/80">{email.trim()}</p>
                        </dd>
                      </div>
                      <div className="flex items-start justify-between gap-4 bg-[#0b0b0b] px-4 py-3.5">
                        <dt className="text-[13px] font-semibold uppercase tracking-[0.04em] text-white/80">
                          Date
                        </dt>
                        <dd className="text-right text-sm text-white/85">
                          {formatTrainingDate(selectedDate)}
                        </dd>
                      </div>
                      <div className="flex items-start justify-between gap-4 bg-[#0b0b0b] px-4 py-3.5">
                        <dt className="text-[13px] font-semibold uppercase tracking-[0.04em] text-white/80">
                          Time
                        </dt>
                        <dd className="text-right text-sm text-white/85">
                          {formatTrainingTime(selectedTime)}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-5 border border-white/10 bg-white/[0.02] p-4">
                      <p className="text-[13px] font-semibold uppercase tracking-[0.04em] text-white/80">
                        What happens next
                      </p>
                      <ul className="mt-3 space-y-2">
                        {(isSaketh ? trainingPackage.features.slice(0, 3) : [
                          'A 1:1 consultation with the coaching team',
                          'Review of your training history and goals',
                          'A program recommendation before you commit',
                        ]).map((line) => (
                          <li
                            key={line}
                            className="flex items-start gap-2 text-sm leading-relaxed text-white/80"
                          >
                            <Check className="mt-0.5 h-3 w-3 flex-none text-white/70" />
                            {line}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="min-w-0 md:col-span-5">
                    <div className="border border-white/20 bg-white/[0.03] p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[13px] font-semibold uppercase tracking-[0.04em] text-white/80">
                            Due today
                          </p>
                          <p className="mt-1 font-serif text-4xl">₹{content.consultationFee}</p>
                        </div>
                        <CreditCard className="mt-1 h-5 w-5 text-white/80" />
                      </div>
                      <p className="mt-3 border-t border-white/10 pt-3 text-sm leading-relaxed text-white/80">
                        {CONSULTATION_POLICY.replace('₹299', '₹' + content.consultationFee)}
                      </p>
                    </div>

                    <label className="mt-4 flex cursor-pointer items-start gap-3 border border-white/10 p-4">
                      <input
                        type="checkbox"
                        checked={acceptedPolicy}
                        onChange={(event) => setAcceptedFee(event.target.checked ? content.consultationFee : null)}
                        className="mt-0.5 h-4 w-4 flex-none accent-white"
                      />
                      <span className="text-sm leading-relaxed text-white/80">
                        I understand and accept the consultation policy above, including the
                        membership credit and cancellation terms.
                      </span>
                    </label>

                    {error && (
                      <div
                        role="alert"
                        className="mt-4 flex items-start gap-2 border border-white/25 bg-white/[0.05] px-4 py-3 text-sm leading-relaxed text-white/75"
                      >
                        <XCircle className="mt-0.5 h-4 w-4 flex-none" />
                        {error}
                      </div>
                    )}
                    {paymentMessage && (
                      <div className="mt-4 flex items-start gap-2 border border-white/15 px-4 py-3 text-sm leading-relaxed text-white/80">
                        <Info className="mt-0.5 h-4 w-4 flex-none" />
                        {paymentMessage}
                      </div>
                    )}

                    <div className="mt-4 flex items-start gap-2.5 border border-white/10 bg-white/[0.02] p-3.5">
                      <ShieldCheck className="mt-0.5 h-3.5 w-3.5 flex-none text-white/80" />
                      <p className="text-sm leading-relaxed text-white/80">
                        {isDemo
                          ? 'Demo mode: no payment is collected. Connect Supabase and Razorpay to accept live fees.'
                          : 'Secure checkout via Razorpay. Your slot is held while you complete payment.'}
                      </p>
                    </div>
                  </div>
                </div>
              </form>
            </div>
          )}

          {step === 'confirmed' && confirmedBooking && (
            <div className="p-5 md:p-8">
              <div className="mx-auto max-w-3xl text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-white/25 bg-white/5">
                  <CheckCircle2 className="h-7 w-7 text-white" />
                </div>
                <p className="mt-6 text-[13px] font-semibold uppercase tracking-[0.04em] text-white/80">
                  {isDemo ? 'Demo booking confirmed' : 'Payment received'}
                </p>
                <h3 className="mt-3 font-serif text-3xl leading-tight md:text-4xl">
                  You&rsquo;re on the calendar.
                </h3>
                <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-white/80">
                  {isDemo
                    ? 'This is a demo booking. It is saved in this browser only, so the admin has not been notified.'
                    : `Your coach has been notified. A confirmation is on its way to ${confirmedBooking.clientEmail || email.trim()}; the meeting link will arrive there before the session and will also appear in My Dashboard.`}
                </p>
                {isDemo && (
                  <p className="mx-auto mt-4 max-w-md border border-dashed border-white/25 px-4 py-2 text-sm leading-relaxed text-white/80">
                    Demo mode: no payment was collected. Connect Supabase and Razorpay to accept
                    live consultation fees and admin notifications.
                  </p>
                )}
              </div>

              <div className="mx-auto mt-8 max-w-3xl">
                <dl className="grid gap-px overflow-hidden border border-white/10 bg-white/10 sm:grid-cols-2">
                  {[
                    ['Client', confirmedBooking.clientName],
                    ['Phone', confirmedBooking.phone],
                    ['Email', confirmedBooking.clientEmail || email.trim()],
                    [isSaketh ? 'Consultation' : 'Program', confirmedBooking.packageTitle],
                    [
                      'Consultation fee',
                      isDemo
                        ? `₹${confirmedBooking.depositAmount} demo · not charged`
                        : `₹${confirmedBooking.depositAmount} paid`,
                    ],
                    ['Date', formatTrainingDate(confirmedBooking.date)],
                    ['Time', formatTrainingTime(confirmedBooking.time)],
                  ].map(([label, value]) => (
                    <div key={label} className="bg-[#080808] p-5 md:p-6">
                      <dt className="text-[13px] uppercase tracking-[0.04em] text-white/80">
                        {label}
                      </dt>
                      <dd className="mt-1.5 text-sm text-white/85">{value}</dd>
                    </div>
                  ))}
                </dl>

                <div className="mt-5 flex items-start gap-3 border border-white/15 bg-white/[0.03] p-4">
                  <ShieldCheck className="mt-0.5 h-4 w-4 flex-none text-white/70" />
                  <p className="text-sm leading-relaxed text-white/80">
                    {CONSULTATION_POLICY.replace('₹299', '₹' + confirmedBooking.depositAmount)}
                  </p>
                </div>

                <div className="mt-5 text-center">
                  <button
                    type="button"
                    onClick={() => onNavigate('training')}
                    className="inline-flex items-center gap-2 border-b border-white/30 pb-1 text-[13px] font-semibold uppercase tracking-[0.04em] text-white/80 transition-colors hover:border-white hover:text-white"
                  >
                    Explore coaching &amp; nutrition
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* -------------------------------------------------------------- Footer */}
        {step === 'details' && (
          <div className="flex-none border-t border-white/10 bg-[#0b0b0b] px-5 py-3.5 md:px-7">
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="flex flex-none items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.04em] text-white/80">
                  <Clock3 className="h-3.5 w-3.5 text-white/80" />
                  {selectedDate
                    ? `Times on ${formatTrainingDate(selectedDate)}`
                    : 'Choose an open date'}
                </p>

                {selectedDate ? (
                  slotsLoading ? (
                    <div className="flex flex-wrap items-center gap-2" aria-busy="true">
                      <LoadingLabel label="Loading available times" />
                      {Array.from({ length: 4 }).map((_, index) => (
                        <Skeleton key={index} className="h-9 w-20" />
                      ))}
                    </div>
                  ) : timesForDate.length > 0 ? (
                    <div className="flex flex-wrap gap-2 sm:justify-end">
                      {timesForDate.map((slot) => {
                        const active = selectedTime === slot.time;
                        return (
                          <button
                            key={slot.id}
                            type="button"
                            onClick={() => setSelectedTime(slot.time)}
                            aria-pressed={active}
                            className={`border px-4 py-2 text-sm font-semibold uppercase tracking-[0.04em] transition-colors ${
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
                  ) : (
                    <p className="text-sm leading-relaxed text-white/80">
                      No open times remain on this date. Choose another box.
                    </p>
                  )
                ) : datesWithAvailability.size === 0 && !slotsLoading ? (
                  <p className="max-w-md text-sm leading-relaxed text-white/80">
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
                ) : (
                  <p className="text-sm text-white/80">
                    Pick a date from the calendar to see times.
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-2 border-t border-white/10 pt-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[13px] font-semibold uppercase tracking-[0.04em] text-white/80">
                  {selectedDate && selectedTime
                    ? `${formatTrainingDate(selectedDate)} · ${formatTrainingTime(selectedTime)}`
                    : 'Choose a time to continue'}
                </p>
                <div className="flex flex-row gap-2 sm:justify-end">
                  <button
                    type="button"
                    onClick={onChangePackage}
                    aria-label={backLabel}
                    className="inline-flex flex-none items-center justify-center gap-1.5 border border-white/25 px-3 py-3 text-[13px] font-bold uppercase tracking-[0.04em] text-white transition-colors hover:border-white hover:bg-white/[0.04] sm:gap-2 sm:px-5"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span className="sm:hidden">Back</span>
                    <span className="hidden sm:inline">{backLabel}</span>
                  </button>
                  <button
                    type="submit"
                    form={detailsFormId}
                    disabled={!selectedDate || !selectedTime}
                    className="inline-flex flex-1 items-center justify-center gap-2 bg-white px-5 py-3 text-[13px] font-bold uppercase tracking-[0.04em] text-[#080808] transition-colors hover:bg-[#d4d4d4] disabled:cursor-not-allowed disabled:opacity-35 sm:flex-none"
                  >
                    Continue to payment
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 'payment' && (
          <div className="flex-none border-t border-white/10 bg-[#0b0b0b] px-5 py-4 md:px-7">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <p className="text-[13px] font-semibold uppercase tracking-[0.04em] text-white/80">
                {isDemo ? 'Demo checkout · no charge' : 'Secure checkout via Razorpay'}
              </p>
              <div className="flex flex-row gap-2 sm:justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setPaymentMessage('');
                    setStep('details');
                  }}
                  disabled={isPaying}
                  aria-label="Back to details"
                  className="inline-flex flex-none items-center justify-center gap-1.5 border border-white/25 px-3 py-3 text-[13px] font-bold uppercase tracking-[0.04em] text-white transition-colors hover:border-white hover:bg-white/[0.04] disabled:cursor-not-allowed disabled:opacity-40 sm:gap-2 sm:px-5"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>
                <button
                  type="submit"
                  form={paymentFormId}
                  disabled={isPaying}
                  aria-busy={isPaying}
                  className="inline-flex flex-1 items-center justify-center gap-2 bg-white px-5 py-3 text-[13px] font-bold uppercase tracking-[0.04em] text-[#080808] transition-colors hover:bg-[#d4d4d4] disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
                >
                  {isPaying ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Processing…
                    </>
                  ) : isDemo ? (
                    <>
                      Confirm demo booking · no charge
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </>
                  ) : (
                    <>
                      Pay ₹{content.consultationFee}{' '}&amp; confirm
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {step === 'confirmed' && (
          <div className="flex-none border-t border-white/10 bg-[#0b0b0b] px-5 py-4 md:px-7">
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={resetForAnother}
                className="inline-flex items-center justify-center gap-2 border border-white/25 px-5 py-3 text-[13px] font-bold uppercase tracking-[0.04em] text-white transition-colors hover:border-white hover:bg-white/[0.04]"
              >
                Book another consultation
              </button>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center justify-center gap-2 bg-white px-6 py-3 text-[13px] font-bold uppercase tracking-[0.04em] text-[#080808] transition-colors hover:bg-[#d4d4d4]"
              >
                Done
                <Check className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
