'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle,
  Clock,
  ShoppingBag,
  UserCheck,
} from 'lucide-react';
import { ASSET_IMAGES } from '../data';
import {
  CoachingPlan,
  Consultation,
  Course,
  EventSession,
  DietPlan,
  PurchasableProduct,
} from '../types';
import {
  coachingPlanToProduct,
  consultationToProduct,
  courseToProduct,
  dietPlanToProduct,
} from '../lib/products';
import { supabase } from '../lib/supabase';
import { useToast } from './ToastProvider';
import SmartImage from './SmartImage';

interface CoachingViewProps {
  events: EventSession[];
  dietPlans: DietPlan[];
  coachingPlans: CoachingPlan[];
  consultations: Consultation[];
  courses: Course[];
  isSignedIn: boolean;
  onLogin: () => void;
  onAddToCart: (product: PurchasableProduct) => void;
  userName: string;
  userEmail: string;
  userId?: string;
}

const FIELD =
  'w-full border border-white/15 bg-[#080808] px-4 py-3 font-sans text-sm text-white placeholder:text-white/30 focus:border-white focus:outline-none';

export default function CoachingView({
  events,
  dietPlans,
  coachingPlans,
  consultations,
  courses,
  isSignedIn,
  onLogin,
  onAddToCart,
  userName,
  userEmail,
  userId,
}: CoachingViewProps) {
  const { toast } = useToast();
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [bookedSessions, setBookedSessions] = useState<string[]>([]);
  const [authPrompt, setAuthPrompt] = useState<string>('');
  const [transformationUser, setTransformationUser] = useState<'marcus' | 'elena'>('marcus');
  const [transformationSlider, setTransformationSlider] = useState<number>(50);

  const [bookingDate, setBookingDate] = useState<string>('');
  const [bookingTime, setBookingTime] = useState<string>('');
  const [bookingName, setBookingName] = useState<string>('');
  const [bookingEmail, setBookingEmail] = useState<string>('');
  const [isBookingSubmitting, setIsBookingSubmitting] = useState<boolean>(false);
  const [isBookingSuccess, setIsBookingSuccess] = useState<boolean>(false);

  // Next 5 upcoming weekdays, generated from today so the slots never go stale.
  const availableDays = useMemo(() => {
    const days: { value: string; label: string }[] = [];
    const base = new Date();
    let added = 0;
    let offset = 1;

    while (added < 5 && offset < 30) {
      const candidate = new Date(base);
      candidate.setDate(base.getDate() + offset);
      const weekday = candidate.getDay();

      if (weekday !== 0 && weekday !== 6) {
        days.push({
          value: candidate.toISOString().slice(0, 10),
          label: candidate.toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
          }),
        });
        added += 1;
      }
      offset += 1;
    }

    return days;
  }, []);

  const availableTimes = ['09:00 AM EST', '11:30 AM EST', '02:00 PM EST', '04:30 PM EST'];

  useEffect(() => {
    if (!bookingName && userName) setBookingName(userName);
    if (!bookingEmail && userEmail) setBookingEmail(userEmail);
  }, [bookingEmail, bookingName, userEmail, userName]);

  const handleRSVP = async (eventId: string) => {
    if (!isSignedIn) {
      setAuthPrompt('Please sign in to join coaching calls.');
      onLogin();
      return;
    }
    if (bookedSessions.includes(eventId)) return;
    setBookedSessions([...bookedSessions, eventId]);

    // The events table is admin-write-only, so the counter is bumped through a
    // narrow SECURITY DEFINER RPC.
    const { error } = await supabase.rpc('increment_event_joined', { event_uuid: eventId });
    if (error) {
      console.error('RSVP failed:', error);
      toast('Could not confirm your spot. Please try again.', 'error');
    } else {
      toast("You're on the list. See you there.", 'success');
    }
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      setAuthPrompt('Please sign in to book a session.');
      onLogin();
      return;
    }
    if (!bookingDate || !bookingTime || !bookingName || !bookingEmail || !userId) return;

    setIsBookingSubmitting(true);
    try {
      const { error } = await supabase.from('bookings').insert({
        id: `bk_${userId}_${Date.now()}`,
        user_id: userId,
        name: bookingName,
        email: bookingEmail,
        plan: selectedPlan,
        session_date: bookingDate,
        session_time: bookingTime,
        status: 'confirmed',
      });

      if (error) throw error;
      setIsBookingSuccess(true);
      toast('Consultation booked successfully.', 'success');
    } catch (err) {
      console.error('Booking failed:', err);
      toast('Booking failed. Please try again.', 'error');
    } finally {
      setIsBookingSubmitting(false);
    }
  };

  const resetBookingForm = () => {
    setIsBookingSuccess(false);
    setBookingDate('');
    setBookingTime('');
    setBookingName('');
    setBookingEmail('');
  };

  const handleSelectPlan = (planTitle: string) => {
    if (!isSignedIn) {
      setAuthPrompt('Please sign in to select a plan.');
      onLogin();
      return;
    }
    setSelectedPlan(planTitle);
    const el = document.getElementById('scheduler-module');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleAddProduct = (product: PurchasableProduct) => {
    if (!isSignedIn) {
      setAuthPrompt('Please sign in to purchase.');
      onLogin();
      return;
    }
    onAddToCart(product);
  };

  return (
    <div className="bg-[#080808] text-white">
      {/* Page header */}
      <section className="border-b border-white/10">
        <div className="mx-auto max-w-[1440px] px-5 pb-12 pt-28 md:px-8 md:pb-16 md:pt-36 lg:px-10">
          <div className="flex items-center gap-3">
            <span className="h-px w-8 bg-white/40" />
            <p className="text-[9px] font-semibold uppercase tracking-[0.34em] text-white/50">
              Coaching &amp; consultations
            </p>
          </div>
          <div className="mt-7 grid gap-6 lg:grid-cols-12 lg:items-end">
            <h1 className="font-serif text-[clamp(2.8rem,7vw,6rem)] leading-[0.95] tracking-[-0.035em] lg:col-span-8">
              Work with me.
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-white/55 lg:col-span-4">
              Choose a structured nutrition protocol, a private consultation, or full 1:1
              coaching. Every option is built on the same principle: real food, precise
              numbers, honest accountability.
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1440px] px-5 py-12 md:px-8 md:py-16 lg:px-10">
        {authPrompt && (
          <div className="mb-8 flex items-center justify-between gap-4 border border-white/20 bg-white/[0.04] px-4 py-3">
            <p className="text-[11px] text-white/75">{authPrompt}</p>
            <button
              onClick={() => setAuthPrompt('')}
              className="text-[9px] uppercase tracking-[0.16em] text-white/50 hover:text-white"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Diet protocols */}
        <section className="mb-16 md:mb-20">
          <div className="mb-6 flex flex-col gap-3 border-b border-white/10 pb-5 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.26em] text-white/40">
                01 — Nutrition protocols
              </p>
              <h2 className="mt-2 font-serif text-2xl leading-tight md:text-4xl">
                Choose your protocol.
              </h2>
            </div>
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-white/35">
              {dietPlans.length} plans
            </p>
          </div>

          <div className="grid gap-px overflow-hidden border border-white/10 bg-white/10 sm:grid-cols-2 xl:grid-cols-3">
            {dietPlans.map((plan) => (
              <article key={plan.id} className="group flex flex-col bg-[#0b0b0b]">
                <div className="relative aspect-[16/10] overflow-hidden bg-[#111111]">
                  <SmartImage
                    src={plan.image}
                    alt={plan.title}
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#080808]/70 to-transparent" />
                  {plan.badge && (
                    <span className="absolute left-4 top-4 bg-white px-2.5 py-1 text-[8px] font-bold uppercase tracking-[0.16em] text-[#080808]">
                      {plan.badge}
                    </span>
                  )}
                  {plan.popular && (
                    <span className="absolute right-4 top-4 border border-white/30 bg-[#080808]/60 px-2 py-1 text-[8px] font-semibold uppercase tracking-[0.16em] text-white backdrop-blur-sm">
                      Popular
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="font-serif text-xl leading-snug">{plan.title}</h3>
                  <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-white/45">
                    {plan.description}
                  </p>
                  <div className="mt-auto flex items-center justify-between border-t border-white/10 pt-4">
                    <span className="font-serif text-xl">
                      ₹{plan.price.toLocaleString('en-IN')}
                      <span className="ml-1 font-sans text-[9px] uppercase tracking-wider text-white/35">
                        / {plan.period}
                      </span>
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleSelectPlan(plan.title)}
                        className="border border-white/20 px-3 py-2 text-[9px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:border-white hover:bg-white hover:text-[#080808]"
                      >
                        Select
                      </button>
                      <button
                        onClick={() => handleAddProduct(dietPlanToProduct(plan))}
                        aria-label={`Add ${plan.title} to cart`}
                        className="flex h-8 w-8 items-center justify-center bg-white text-[#080808] transition-colors hover:bg-[#d4d4d4]"
                      >
                        <ShoppingBag className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* 1:1 coaching */}
        {coachingPlans.length > 0 && (
          <section className="mb-16 md:mb-20">
            <div className="mb-6 flex flex-col gap-3 border-b border-white/10 pb-5 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-[0.26em] text-white/40">
                  02 — Private coaching
                </p>
                <h2 className="mt-2 font-serif text-2xl leading-tight md:text-4xl">
                  1:1 coaching programs.
                </h2>
              </div>
              <p className="max-w-xs text-[11px] leading-relaxed text-white/40">
                Weekly check-ins · WhatsApp support · Nutrition guidance · Progress tracking
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {coachingPlans.map((tier) => (
                <article
                  key={tier.id}
                  className={`flex flex-col border p-6 ${
                    tier.popular ? 'border-white/40 bg-[#0f0f0f]' : 'border-white/10 bg-[#0b0b0b]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-[8px] font-semibold uppercase tracking-[0.2em] text-white/40">
                      {tier.duration}
                    </p>
                    {tier.badge && (
                      <span className="bg-white px-2 py-1 text-[8px] font-bold uppercase tracking-[0.14em] text-[#080808]">
                        {tier.badge}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-5 font-serif text-2xl leading-tight">{tier.title}</h3>
                  <p className="mt-2 text-[11px] leading-relaxed text-white/45">{tier.description}</p>

                  <ul className="mt-5 space-y-2 border-t border-white/10 pt-5">
                    {tier.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2 text-[11px] text-white/60">
                        <Check className="mt-0.5 h-3 w-3 flex-none text-white/70" />
                        {feature}
                      </li>
                    ))}
                  </ul>

                  <div className="mt-auto pt-8">
                    <p className="font-serif text-3xl">
                      ₹{tier.price.toLocaleString('en-IN')}
                    </p>
                    <div className="mt-4 flex gap-2">
                      <button
                        onClick={() => handleSelectPlan(tier.title)}
                        className="flex-1 border border-white/25 px-3 py-3 text-[9px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:border-white hover:bg-white/[0.05]"
                      >
                        Book a call
                      </button>
                      <button
                        onClick={() => handleAddProduct(coachingPlanToProduct(tier))}
                        className="flex items-center justify-center gap-1.5 bg-white px-3 py-3 text-[9px] font-bold uppercase tracking-[0.14em] text-[#080808] transition-colors hover:bg-[#d4d4d4]"
                      >
                        <ShoppingBag className="h-3.5 w-3.5" />
                        Add
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Consultations */}
        {consultations.length > 0 && (
          <section className="mb-16 md:mb-20">
            <div className="mb-6 border-b border-white/10 pb-5">
              <p className="text-[9px] font-semibold uppercase tracking-[0.26em] text-white/40">
                03 — Single sessions
              </p>
              <h2 className="mt-2 font-serif text-2xl leading-tight md:text-4xl">Consultations.</h2>
            </div>

            <div className="grid gap-px overflow-hidden border border-white/10 bg-white/10 sm:grid-cols-2">
              {consultations.map((item) => (
                <article key={item.id} className="flex items-stretch bg-[#0b0b0b]">
                  <div className="relative w-24 flex-none overflow-hidden bg-[#111111] sm:w-32">
                    <SmartImage
                      src={item.image}
                      alt={item.title}
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col justify-between p-4 md:p-5">
                    <div>
                      <p className="text-[8px] font-semibold uppercase tracking-[0.18em] text-white/35">
                        {item.duration} · 1:1
                      </p>
                      <h3 className="mt-1.5 font-serif text-lg leading-snug">{item.title}</h3>
                      <p className="mt-1.5 line-clamp-2 text-[10px] leading-relaxed text-white/45">
                        {item.description}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                      <span className="font-serif text-lg">₹{item.price.toLocaleString('en-IN')}</span>
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => handleSelectPlan(item.title)}
                          className="border border-white/20 px-2.5 py-1.5 text-[8px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:border-white hover:bg-white hover:text-[#080808]"
                        >
                          Book
                        </button>
                        <button
                          onClick={() => handleAddProduct(consultationToProduct(item))}
                          aria-label={`Add ${item.title} to cart`}
                          className="flex h-7 w-7 items-center justify-center bg-white text-[#080808] transition-colors hover:bg-[#d4d4d4]"
                        >
                          <ShoppingBag className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Courses */}
        {courses.length > 0 && (
          <section className="mb-16 md:mb-20">
            <div className="grid overflow-hidden border border-white/10 lg:grid-cols-2">
              <div className="relative min-h-[260px] bg-[#111111]">
                <SmartImage
                  src={courses[0].image}
                  alt={courses[0].title}
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#080808]/60 to-transparent" />
              </div>
              <div className="flex flex-col justify-center bg-[#0b0b0b] p-6 md:p-10">
                <p className="text-[9px] font-semibold uppercase tracking-[0.26em] text-white/40">
                  04 — Self-paced
                </p>
                <h2 className="mt-3 font-serif text-2xl leading-tight md:text-4xl">
                  {courses[0].title}
                </h2>
                <p className="mt-3 max-w-md text-sm leading-relaxed text-white/50">
                  {courses[0].description}
                </p>
                <ul className="mt-5 space-y-2">
                  {courses[0].features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2 text-[11px] text-white/60">
                      <Check className="mt-0.5 h-3 w-3 flex-none text-white/70" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <div className="mt-7 flex items-center justify-between border-t border-white/10 pt-5">
                  <span className="font-serif text-2xl">₹{courses[0].price.toLocaleString('en-IN')}</span>
                  <button
                    onClick={() => handleAddProduct(courseToProduct(courses[0]))}
                    className="inline-flex items-center gap-2 bg-white px-5 py-3 text-[9px] font-bold uppercase tracking-[0.16em] text-[#080808] transition-colors hover:bg-[#d4d4d4]"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" /> Add course
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Accountability + transformation */}
        <section className="mb-16 grid gap-4 md:mb-20 lg:grid-cols-2">
          <div className="border border-white/10 bg-[#0b0b0b] p-6 md:p-8">
            <div className="flex items-center gap-3">
              <UserCheck className="h-5 w-5 text-white/70" />
              <p className="text-[9px] font-semibold uppercase tracking-[0.22em] text-white/40">
                Accountability
              </p>
            </div>
            <h2 className="mt-5 font-serif text-2xl leading-tight md:text-3xl">
              You are not doing this alone.
            </h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-white/50">
              Direct WhatsApp access and weekly audits keep the plan honest. Small drift gets
              corrected before it becomes another restart.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-px bg-white/10">
              <div className="bg-[#080808] p-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white">24/7 access</p>
                <p className="mt-1 text-[10px] text-white/40">Direct line to coach</p>
              </div>
              <div className="bg-[#080808] p-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white">Weekly call</p>
                <p className="mt-1 text-[10px] text-white/40">Private progress audit</p>
              </div>
            </div>
          </div>

          <div className="border border-white/10 bg-[#0b0b0b] p-6 md:p-8">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-[0.22em] text-white/40">
                  Transformation
                </p>
                <h2 className="mt-2 font-serif text-2xl leading-tight">Before / after</h2>
              </div>
              <div className="flex gap-1.5">
                {(['marcus', 'elena'] as const).map((name) => (
                  <button
                    key={name}
                    onClick={() => setTransformationUser(name)}
                    className={`border px-3 py-1.5 text-[8px] font-bold uppercase tracking-[0.16em] transition-colors ${
                      transformationUser === name
                        ? 'border-white bg-white text-[#080808]'
                        : 'border-white/20 text-white/55 hover:border-white/50 hover:text-white'
                    }`}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative mt-5 aspect-video w-full overflow-hidden border border-white/10">
              <SmartImage
                src={
                  transformationUser === 'marcus'
                    ? ASSET_IMAGES.marcusBefore
                    : ASSET_IMAGES.elenaBefore
                }
                alt="Before"
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div
                className="absolute inset-0 overflow-hidden"
                style={{
                  clipPath: `polygon(0 0, ${transformationSlider}% 0, ${transformationSlider}% 100%, 0 100%)`,
                }}
              >
                <SmartImage
                  src={
                    transformationUser === 'marcus'
                      ? ASSET_IMAGES.marcusAfter
                      : ASSET_IMAGES.elenaAfter
                  }
                  alt="After"
                  className="absolute inset-0 h-full w-full object-cover"
                />
              </div>
              <div
                className="absolute bottom-0 top-0 z-20 w-0.5 bg-white"
                style={{ left: `${transformationSlider}%` }}
              />
              <span className="absolute left-3 top-3 bg-[#080808]/70 px-2 py-1 text-[8px] uppercase tracking-[0.16em] text-white/70 backdrop-blur-sm">
                After
              </span>
              <span className="absolute right-3 top-3 border border-white/30 bg-[#080808]/70 px-2 py-1 text-[8px] uppercase tracking-[0.16em] text-white/70 backdrop-blur-sm">
                Before
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={transformationSlider}
              onChange={(event) => setTransformationSlider(Number(event.target.value))}
              aria-label="Compare before and after"
              className="mt-4 w-full accent-white"
            />
            <div className="mt-1 flex justify-between text-[9px] uppercase tracking-[0.14em] text-white/35">
              <span>Transformation</span>
              <span>
                {transformationUser === 'marcus' ? '-32 lbs in 12 weeks' : '-24 lbs in 16 weeks'}
              </span>
            </div>
          </div>
        </section>

        {/* Workshops */}
        {events.length > 0 && (
          <section className="mb-16 md:mb-20">
            <div className="mb-6 border-b border-white/10 pb-5">
              <p className="text-[9px] font-semibold uppercase tracking-[0.26em] text-white/40">
                05 — Live
              </p>
              <h2 className="mt-2 font-serif text-2xl leading-tight md:text-4xl">Upcoming workshops.</h2>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {events.map((event) => (
                <article key={event.id} className="flex border border-white/10 bg-[#0b0b0b]">
                  <div className="relative w-24 flex-none overflow-hidden bg-[#111111] sm:w-32">
                    <SmartImage
                      src={event.image}
                      alt={event.title}
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-black/45" />
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="font-serif text-2xl leading-none text-white">{event.date}</span>
                      <span className="mt-1 text-[8px] font-bold uppercase tracking-[0.2em] text-white/70">
                        {event.month}
                      </span>
                    </div>
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col justify-between p-5">
                    <div>
                      <p className="text-[8px] font-semibold uppercase tracking-[0.18em] text-white/40">
                        {event.tag}
                      </p>
                      <h3 className="mt-1.5 font-serif text-lg leading-snug">{event.title}</h3>
                      <p className="mt-1.5 line-clamp-2 text-[10px] leading-relaxed text-white/45">
                        {event.description}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                      <span className="flex items-center gap-1.5 font-mono text-[9px] text-white/40">
                        <Clock className="h-3 w-3" />
                        {event.time}
                      </span>
                      <button
                        onClick={() => handleRSVP(event.id)}
                        className={`border px-3 py-1.5 text-[8px] font-bold uppercase tracking-[0.16em] transition-colors ${
                          bookedSessions.includes(event.id)
                            ? 'border-white bg-white text-[#080808]'
                            : 'border-white/25 text-white hover:border-white hover:bg-white hover:text-[#080808]'
                        }`}
                      >
                        {bookedSessions.includes(event.id) ? 'Joined' : 'Join'}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Booking */}
        <section id="scheduler-module" className="scroll-mt-28">
          <div className="grid overflow-hidden border border-white/15 lg:grid-cols-5">
            <div className="bg-[#0f0f0f] p-6 md:p-10 lg:col-span-2">
              <p className="text-[9px] font-semibold uppercase tracking-[0.26em] text-white/40">
                Book a consultation
              </p>
              <h2 className="mt-4 font-serif text-3xl leading-tight md:text-4xl">
                Let us look at your week.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-white/50">
                Pick a time and tell me what you are working with. You will leave with a
                clear starting point, whether or not we continue together.
              </p>
              <ul className="mt-8 space-y-3 text-[11px] text-white/55">
                <li className="flex items-center gap-2">
                  <Calendar className="h-3.5 w-3.5 text-white/60" />
                  Weekday slots, next two weeks
                </li>
                <li className="flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5 text-white/60" />
                  45–60 minute private session
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle className="h-3.5 w-3.5 text-white/60" />
                  Confirmation sent to your email
                </li>
              </ul>
            </div>

            <div className="bg-[#0b0b0b] p-6 md:p-10 lg:col-span-3">
              {!isSignedIn && (
                <div className="mb-5 border border-white/20 bg-white/[0.04] px-4 py-3 text-center">
                  <p className="text-[11px] text-white/70">Sign in to book a coaching session.</p>
                  <button
                    onClick={onLogin}
                    className="mt-2 bg-white px-4 py-2 text-[9px] font-bold uppercase tracking-[0.16em] text-[#080808] transition-colors hover:bg-[#d4d4d4]"
                  >
                    Sign in with Google
                  </button>
                </div>
              )}

              {isBookingSuccess ? (
                <div className="space-y-5 py-4 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-white/25 bg-white/5">
                    <CheckCircle className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <h3 className="font-serif text-2xl">Confirmed.</h3>
                    <p className="mt-1 text-xs text-white/45">
                      Your session with Coach Saketh is booked.
                    </p>
                  </div>
                  <div className="mx-auto max-w-sm space-y-2 border border-white/10 bg-[#080808] p-4 text-left font-mono text-xs">
                    <div className="flex justify-between gap-4">
                      <span className="text-white/40">Client</span>
                      <span className="text-white">{bookingName}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-white/40">Plan</span>
                      <span className="text-right text-white">{selectedPlan || 'Consultation'}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-white/40">Date</span>
                      <span className="text-white">{bookingDate}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-white/40">Time</span>
                      <span className="text-white">{bookingTime}</span>
                    </div>
                  </div>
                  <button
                    onClick={resetBookingForm}
                    className="bg-white px-5 py-3 text-[9px] font-bold uppercase tracking-[0.16em] text-[#080808] transition-colors hover:bg-[#d4d4d4]"
                  >
                    Book another
                  </button>
                </div>
              ) : (
                <form onSubmit={handleBookingSubmit} className="space-y-4">
                  {selectedPlan && (
                    <div className="flex items-center justify-between border border-white/20 bg-white/[0.05] px-4 py-3">
                      <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-white/60">
                        Selected: {selectedPlan}
                      </span>
                      <CheckCircle className="h-4 w-4 text-white" />
                    </div>
                  )}

                  <div>
                    <label className="mb-1.5 block text-[9px] font-semibold uppercase tracking-[0.16em] text-white/40">
                      Topic
                    </label>
                    <select
                      value={selectedPlan ?? ''}
                      onChange={(event) => setSelectedPlan(event.target.value || null)}
                      className={FIELD}
                    >
                      <option value="">General consultation</option>
                      {dietPlans.map((plan) => (
                        <option key={plan.id} value={plan.title}>
                          {plan.title}
                        </option>
                      ))}
                      {coachingPlans.map((tier) => (
                        <option key={tier.id} value={tier.title}>
                          {tier.title}
                        </option>
                      ))}
                      {consultations.map((item) => (
                        <option key={item.id} value={item.title}>
                          {item.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-[9px] font-semibold uppercase tracking-[0.16em] text-white/40">
                        Full name
                      </label>
                      <input
                        type="text"
                        required
                        value={bookingName}
                        onChange={(event) => setBookingName(event.target.value)}
                        placeholder="Your name"
                        className={FIELD}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-[9px] font-semibold uppercase tracking-[0.16em] text-white/40">
                        Email
                      </label>
                      <input
                        type="email"
                        required
                        value={bookingEmail}
                        onChange={(event) => setBookingEmail(event.target.value)}
                        placeholder="your@email.com"
                        className={FIELD}
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-[9px] font-semibold uppercase tracking-[0.16em] text-white/40">
                        Date
                      </label>
                      <select
                        required
                        value={bookingDate}
                        onChange={(event) => setBookingDate(event.target.value)}
                        className={FIELD}
                      >
                        <option value="">Select a day</option>
                        {availableDays.map((day) => (
                          <option key={day.value} value={day.value}>
                            {day.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-[9px] font-semibold uppercase tracking-[0.16em] text-white/40">
                        Time
                      </label>
                      <select
                        required
                        value={bookingTime}
                        onChange={(event) => setBookingTime(event.target.value)}
                        className={FIELD}
                      >
                        <option value="">Select time</option>
                        {availableTimes.map((time) => (
                          <option key={time} value={time}>
                            {time}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isBookingSubmitting || !isSignedIn}
                    className="flex w-full items-center justify-center gap-2 bg-white py-4 text-[10px] font-bold uppercase tracking-[0.18em] text-[#080808] transition-colors hover:bg-[#d4d4d4] disabled:opacity-40"
                  >
                    {isBookingSubmitting ? 'Booking…' : 'Confirm booking'}
                    <ArrowUpRight className="h-4 w-4" />
                  </button>
                  <p className="text-center text-[9px] uppercase tracking-[0.14em] text-white/30">
                    No charge for the introductory call.
                  </p>
                </form>
              )}
            </div>
          </div>
        </section>

        {/* Closing link */}
        <div className="mt-14 flex flex-col items-start justify-between gap-5 border-t border-white/10 pt-8 md:flex-row md:items-center">
          <p className="max-w-md text-sm leading-relaxed text-white/45">
            Not sure which option fits? Start with a cookbook and test the approach in your
            own kitchen first.
          </p>
          <button
            onClick={() => {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="group inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/65 transition-colors hover:text-white"
          >
            Back to top
            <ArrowRight className="-rotate-90 h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
