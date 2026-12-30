'use client';

import {PlanOffer} from './PlanOffer';
import { bestOffer, offerAmounts, seasonalPrice } from '../lib/promo';
import { useSiteContent } from './SiteContentProvider';
import React, { useState } from 'react';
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
  const { content: site, day } = useSiteContent();
  const offer = bestOffer(site.festivals, undefined, day);
  const planPrice = (price:number) => {
    const quote=seasonalPrice(price,offer);
    return <span className="inline-flex max-w-full flex-col items-start gap-2">
      <PlanOffer season={quote.season}/>₹{quote.price.toLocaleString('en-IN')}
    </span>;
  };
  const displayPrice = (price: number) => offer.valid ? (
    <span>₹{offerAmounts(price, offer.rate).total.toLocaleString('en-IN')} <s className="text-sm text-white/50">₹{price.toLocaleString('en-IN')}</s>
      <small className="block font-sans text-xs text-orange-200">{offer.label}</small>
    </span>
  ) : '₹' + price.toLocaleString('en-IN');
  const copy = site.pages.Coaching;
  const { toast } = useToast();
  const [bookedSessions, setBookedSessions] = useState<string[]>([]);
  const [authPrompt, setAuthPrompt] = useState<string>('');
  const [transformationUser, setTransformationUser] = useState('');
  const transformations = site.clients.transformations.filter(item => item.before && item.after);
  const selected = transformations.find(item => item.name === transformationUser) ?? transformations[0];
  const [transformationSlider, setTransformationSlider] = useState<number>(50);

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

  const handleSelectPlan = (service:string) => {
    window.location.assign('/coaching?coach=saketh&service='+service);
  };

  const handleAddProduct = (product: PurchasableProduct) => {
    onAddToCart(product);
  };

  return (
    <div className="bg-[#080808] text-white">
      {/* Page header */}
      <section className="border-b border-white/10">
        <div className="mx-auto max-w-[1440px] px-5 pb-12 pt-28 md:px-8 md:pb-16 md:pt-36 lg:px-10">
          <div className="flex items-center gap-3">
            <span className="h-px w-8 bg-white/40" />
            <p className="text-[9px] font-semibold uppercase tracking-[0.34em] text-white/50">{copy.coachingConsultations} </p>
          </div>
          <div className="mt-7 grid gap-6 lg:grid-cols-12 lg:items-end">
            <h1 className="font-serif text-[clamp(2.8rem,7vw,6rem)] leading-[0.95] tracking-[-0.035em] lg:col-span-8">{copy.workWithMe} </h1>
            <p className="max-w-md text-sm leading-relaxed text-white/55 lg:col-span-4">{copy.chooseAStructuredNutritionProtocol} </p>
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
            >{copy.dismiss} </button>
          </div>
        )}

        {/* Diet protocols */}
        <section className="mb-16 md:mb-20">
          <div className="mb-6 flex flex-col gap-3 border-b border-white/10 pb-5 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.26em] text-white/40">{copy.text01NutritionProtocols} </p>
              <h2 className="mt-2 font-serif text-2xl leading-tight md:text-4xl">{copy.chooseYourProtocol} </h2>
              <p className="mt-3 text-base text-white/85">Your private diet questionnaire opens once your plan payment is confirmed.</p>
            </div>
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-white/35">
              {dietPlans.length} {copy.plans} </p>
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
                    <span className="absolute right-4 top-4 border border-white/30 bg-[#080808]/60 px-2 py-1 text-[8px] font-semibold uppercase tracking-[0.16em] text-white backdrop-blur-sm">{copy.popular} </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="font-serif text-xl leading-snug">{plan.title}</h3>
                  <p className="mt-2 text-sm text-orange-200">Includes one free cookbook</p>
                  <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-white/45">
                    {plan.description}
                  </p>
                  <div className="mt-auto flex items-center justify-between border-t border-white/10 pt-4">
                    <span className="font-serif text-xl">
                      {planPrice(plan.price)}
                      <span className="ml-1 font-sans text-[9px] uppercase tracking-wider text-white/35">
                        / {plan.period}
                      </span>
                    </span>
                    <button
                      onClick={() => handleAddProduct(dietPlanToProduct(plan))}
                      aria-label={`Add ${plan.title} to cart`}
                      className="flex min-h-11 items-center gap-2 rounded-lg bg-orange-400 px-4 py-2 text-sm font-semibold text-black hover:bg-orange-300">
                      <ShoppingBag size={16}/> Add to cart
                    </button>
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
                <p className="text-[9px] font-semibold uppercase tracking-[0.26em] text-white/40">{copy.text02PrivateCoaching} </p>
                <h2 className="mt-2 font-serif text-2xl leading-tight md:text-4xl">{copy.text11CoachingPrograms} </h2>
              </div>
              <p className="max-w-xs text-[11px] leading-relaxed text-white/40">{copy.weeklyCheckInsWhatsAppSupport} </p>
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
                  <p className="mt-2 text-sm text-orange-200">Includes one free cookbook</p>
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
                      {planPrice(tier.price)}
                    </p>
                    <div className="mt-4 flex gap-2">
                      <button
                        onClick={() => handleSelectPlan('coaching')}
                        className="flex-1 border border-white/25 px-3 py-3 text-[9px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:border-white hover:bg-white/[0.05]"
                      >{copy.bookACall} </button>
                      <button
                        onClick={() => handleAddProduct(coachingPlanToProduct(tier))}
                        className="flex items-center justify-center gap-1.5 bg-white px-3 py-3 text-[9px] font-bold uppercase tracking-[0.14em] text-[#080808] transition-colors hover:bg-[#d4d4d4]"
                      >
                        <ShoppingBag className="h-3.5 w-3.5" />{copy.add} </button>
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
              <p className="text-[9px] font-semibold uppercase tracking-[0.26em] text-white/40">{copy.text03SingleSessions} </p>
              <h2 className="mt-2 font-serif text-2xl leading-tight md:text-4xl">{copy.consultations}</h2>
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
                        {item.duration} {copy.text11} </p>
                      <h3 className="mt-1.5 font-serif text-lg leading-snug">{item.title}</h3>
                      <p className="mt-1.5 line-clamp-2 text-[10px] leading-relaxed text-white/45">
                        {item.description}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                      <span className="font-serif text-lg">{displayPrice(item.price)}</span>
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => handleSelectPlan('sessions')}
                          className="border border-white/20 px-2.5 py-1.5 text-[8px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:border-white hover:bg-white hover:text-[#080808]"
                        >{copy.book} </button>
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
                <p className="text-[9px] font-semibold uppercase tracking-[0.26em] text-white/40">{copy.text04SelfPaced} </p>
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
                  <span className="font-serif text-2xl">{displayPrice(courses[0].price)}</span>
                  <button
                    onClick={() => handleAddProduct(courseToProduct(courses[0]))}
                    className="inline-flex items-center gap-2 bg-white px-5 py-3 text-[9px] font-bold uppercase tracking-[0.16em] text-[#080808] transition-colors hover:bg-[#d4d4d4]"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" /> {copy.addCourse} </button>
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
              <p className="text-[9px] font-semibold uppercase tracking-[0.22em] text-white/40">{copy.accountability} </p>
            </div>
            <h2 className="mt-5 font-serif text-2xl leading-tight md:text-3xl">{copy.youAreNotDoingThis} </h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-white/50">{copy.directWhatsAppAccessAndWeekly} </p>
            <div className="mt-6 grid grid-cols-2 gap-px bg-white/10">
              <div className="bg-[#080808] p-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white">{copy.text247Access}</p>
                <p className="mt-1 text-[10px] text-white/40">{copy.directLineToCoach}</p>
              </div>
              <div className="bg-[#080808] p-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white">{copy.weeklyCall}</p>
                <p className="mt-1 text-[10px] text-white/40">{copy.privateProgressAudit}</p>
              </div>
            </div>
          </div>

          {selected && (
          <div className="border border-white/10 bg-[#0b0b0b] p-6 md:p-8">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-[0.22em] text-white/40">{copy.transformation} </p>
                <h2 className="mt-2 font-serif text-2xl leading-tight">{copy.beforeAfter}</h2>
              </div>
              <div className="flex gap-1.5">
                {transformations.map(({ name }) => (
                  <button
                    key={name}
                    onClick={() => setTransformationUser(name)}
                    className={`border px-3 py-1.5 text-[8px] font-bold uppercase tracking-[0.16em] transition-colors ${
                      selected.name === name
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
                src={selected.before}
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
                  src={selected.after}
                  alt="After"
                  className="absolute inset-0 h-full w-full object-cover"
                />
              </div>
              <div
                className="absolute bottom-0 top-0 z-20 w-0.5 bg-white"
                style={{ left: `${transformationSlider}%` }}
              />
              <span className="absolute left-3 top-3 bg-[#080808]/70 px-2 py-1 text-[8px] uppercase tracking-[0.16em] text-white/70 backdrop-blur-sm">{copy.after} </span>
              <span className="absolute right-3 top-3 border border-white/30 bg-[#080808]/70 px-2 py-1 text-[8px] uppercase tracking-[0.16em] text-white/70 backdrop-blur-sm">{copy.before} </span>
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
              <span>{copy.transformation}</span>
              <span>
                {selected.phase}
              </span>
            </div>
          </div>
          )}
        </section>

        {/* Workshops */}
        {events.length > 0 && (
          <section className="mb-16 md:mb-20">
            <div className="mb-6 border-b border-white/10 pb-5">
              <p className="text-[9px] font-semibold uppercase tracking-[0.26em] text-white/40">{copy.text05Live} </p>
              <h2 className="mt-2 font-serif text-2xl leading-tight md:text-4xl">{copy.upcomingWorkshops}</h2>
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

        <a href="/coaching" className="coaching-button">{site.pages.Header.startCoaching}</a>

        {/* Closing link */}
        <div className="mt-14 flex flex-col items-start justify-between gap-5 border-t border-white/10 pt-8 md:flex-row md:items-center">
          <p className="max-w-md text-sm leading-relaxed text-white/45">{copy.notSureWhichOptionFits} </p>
          <button
            onClick={() => {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="group inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/65 transition-colors hover:text-white"
          >{copy.backToTop} <ArrowRight className="-rotate-90 h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
