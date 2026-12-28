'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChefHat,
  Clock3,
  Dumbbell,
  Mail,
  ShoppingBag,
  Sparkles,
  ChevronDown,
  Video,
} from 'lucide-react';
import { COACHING_PLANS, CONSULTATIONS, COURSES, DIET_PLANS } from '../data';
import {
  ActiveTab,
  CoachId,
  CoachingPlan,
  Consultation,
  Course,
  DietPlan,
  PurchasableProduct,
  TrainingPackage,
  TrainingSlot,
} from '../types';
import {
  SAKETH_CONSULTATION_PACKAGE,
  TRAINING_PACKAGES,
  TRAINING_UPDATED_EVENT,
  formatTrainingDate,
  formatTrainingTime,
  getDemoSlots,
  isTrainingSlotPast,
  normalizeCoachId,
  normalizeTrainingPackage,
  toLocalDateString,
} from '../lib/training';
import { fetchTrainingAvailability } from '../lib/trainingAvailability';
import {
  coachingPlanToProduct,
  consultationToProduct,
  courseToProduct,
  dietPlanToProduct,
} from '../lib/products';
import { serviceIds, type ServiceId } from '../lib/sakethServices';
import { supabase } from '../lib/supabase';
import { useSiteContent } from './SiteContentProvider';
import SmartImage from './SmartImage';
import TrainingBookingDialog from './TrainingBookingDialog';
import { LoadingLabel, Skeleton, SkeletonText } from './Skeleton';

interface ConsultationViewProps {
  onNavigate: (tab: ActiveTab) => void;
  dietPlans: DietPlan[];
  coachingPlans: CoachingPlan[];
  consultations: Consultation[];
  courses: Course[];
  isSignedIn: boolean;
  onLogin: () => void;
  onAddToCart: (product: PurchasableProduct) => void;
  userName?: string;
  userEmail?: string;
  isDemo: boolean;
  isCatalogLoading?: boolean;
  onPreviewBooking?: () => void;
}

type CoachAvailability = { date: string; slots: TrainingSlot[] }[];

function scrollToId(id: string) {
  window.setTimeout(() => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 40);
}

function availabilityRange(): { start: string; end: string } {
  const start = new Date();
  const end = new Date(start.getTime() + 41 * 86_400_000);
  return { start: toLocalDateString(start), end: toLocalDateString(end) };
}

function SectionHeading({
  index,
  title,
  body,
  bodySize = 'text-sm',
}: {
  index: string;
  title: string;
  body?: string;
  bodySize?: 'text-sm' | 'text-[13px]';
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 border-b border-white/10 pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="font-mono text-[13px] uppercase tracking-[0.06em] text-white/85">
          {index}
        </p>
        <h3 className="mt-2 font-serif text-2xl leading-tight md:text-3xl">{title}</h3>
      </div>
      {body && <p className={`max-w-xs ${bodySize} leading-relaxed text-white/85`}>{body}</p>}
    </div>
  );
}

function CoachCard({
  id,
  active,
  onSelect,
  image,
  eyebrow,
  name,
  focus,
  tags,
  meta,
}: {
  id: CoachId;
  active: boolean;
  onSelect: (id: CoachId) => void;
  image: string;
  eyebrow: string;
  name: string;
  focus: string;
  tags: string[];
  meta: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(id)}
      aria-pressed={active}
      className={`group relative overflow-hidden border text-left transition-colors ${
        active
          ? 'border-[#ff6b2c] bg-[#111111]'
          : 'border-white/10 bg-[#0b0b0b] hover:border-white/30'
      }`}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-[#111111]">
        <SmartImage
          src={image}
          alt={`${name}, Fit Kaizen coach`}
          className="h-full w-full object-cover object-top"
        />
        <div className="absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-[#080808]/90 to-transparent" />
        <span
          className={`absolute left-4 bottom-4 border px-2.5 py-1 text-[13px] font-bold uppercase tracking-[0.06em] backdrop-blur-sm ${
            active
              ? 'border-[#ff6b2c] bg-[#ff6b2c] text-[#080808]'
              : 'border-white/25 bg-[#080808]/55 text-white/80'
          }`}
        >
          {active ? 'Viewing' : 'View profile'}
        </span>
        <span className="absolute right-3 top-3 bg-black/75 px-2 py-1 sm:top-auto sm:bottom-4 font-mono text-[13px] tracking-[0.06em] text-white/85">
          {id === 'akash' ? '02 / TRAINING' : '01 / NUTRITION'}
        </span>
      </div>

      <div className="p-5 md:p-6">
        <p className="text-[13px] font-semibold uppercase tracking-[0.06em] text-white/85">
          {eyebrow}
        </p>
        <h2 className="mt-2 font-serif text-3xl leading-none md:text-4xl">
          {name}
          <span className={active ? 'text-[#ff6b2c]' : 'text-white/85'}>.</span>
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-white/85">{focus}</p>
        <ul className="mt-4 flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <li
              key={tag}
              className="border border-white/15 px-2 py-1 text-[13px] font-semibold uppercase tracking-[0.06em] text-white/85"
            >
              {tag}
            </li>
          ))}
        </ul>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <span className="text-[13px] uppercase tracking-[0.06em] text-white/85">{meta}</span>
          <span
            className={`inline-flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-[0.06em] ${
              active ? 'text-[#ff9b73]' : 'text-white/85'
            }`}
          >
            {active ? 'Details open' : 'View details'}
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </button>
  );
}

function AkashPanel({
  packages,
  packagesLoading,
  availability,
  availabilityLoading,
  availabilityError,
  onRetryAvailability,
  onBook,
  contentNote,
}: {
  packages: TrainingPackage[];
  packagesLoading: boolean;
  availability: { date: string; slots: TrainingSlot[] }[];
  availabilityLoading: boolean;
  availabilityError: string;
  onRetryAvailability: () => void;
  onBook: (pkg: TrainingPackage, slot?: TrainingSlot) => void;
  contentNote: string;
}) {
  const { content } = useSiteContent();
  const copy = content.pages.Consultation;


  return (
    <div>
      <div className="border-b border-white/10 p-5 md:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[13px] font-semibold uppercase tracking-[0.06em] text-[#ff996c]">{copy.trainingPerformance} </p>
            <h2 className="mt-2 font-serif text-3xl leading-none md:text-4xl">{copy.akash}<span className="text-[#ff6b2c]">.</span>
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-white/85">{copy.text11TrainingTrainingConsultations} </p>
          </div>
          <span className="inline-flex items-center gap-1.5 border border-white/15 px-2.5 py-1.5 text-[13px] font-semibold uppercase tracking-[0.06em] text-white/85">
            <CalendarDays className="h-3 w-3" /> {copy.timesInIST} </span>
        </div>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/85">{copy.naturalBodybuildingAthleteAndFitness} </p>
        <ul className="mt-4 flex flex-wrap gap-1.5">
          {[copy.personalisedProgramming, copy.strengthPhysique, copy.techniqueProgression].map(
            (item) => (
              <li
                key={item}
                className="border border-white/15 px-2.5 py-1 text-[13px] font-semibold uppercase tracking-[0.06em] text-white/85"
              >
                {item}
              </li>
            )
          )}
        </ul>
      </div>

      <div className="space-y-8 p-5 md:p-7">
        <section id="consultation-programs" className="scroll-mt-24">
          <SectionHeading
            index="01 — Training packs"
            title={copy.chooseYourLevel}
            body={contentNote}
          />
          {packagesLoading ? (
            <div className="space-y-3" aria-busy="true">
              <LoadingLabel label={copy.loadingTrainingProgrammes} />
              {[0, 1].map((key) => (
                <div key={key} className="border border-white/10 p-4" aria-hidden="true">
                  <Skeleton className="h-5 w-40" />
                  <SkeletonText lines={2} className="mt-3" />
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {packages.map((pkg) => (
                <article key={pkg.id} className="border border-white/10 bg-[#080808] p-4 md:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-serif text-xl leading-tight md:text-2xl">
                          {pkg.title}
                        </h4>
                        {pkg.badge && (
                          <span className="bg-white px-2 py-0.5 text-[13px] font-bold uppercase tracking-[0.06em] text-[#080808]">
                            {pkg.badge}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[13px] uppercase tracking-[0.06em] text-white/85">
                        {pkg.tagline}
                      </p>
                    </div>
                    <dl className="grid w-full grid-cols-3 gap-2 text-left sm:w-auto sm:text-right">
                      <div>
                        <dt className="text-[13px] uppercase tracking-[0.06em] text-white/85">{copy.length} </dt>
                        <dd className="mt-0.5 text-sm text-white/85">{pkg.duration}</dd>
                      </div>
                      <div>
                        <dt className="text-[13px] uppercase tracking-[0.06em] text-white/85">{copy.sessions} </dt>
                        <dd className="mt-0.5 text-sm text-white/85">
                          {pkg.sessions.replace(' / ', '/')}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[13px] uppercase tracking-[0.06em] text-white/85">{copy.format} </dt>
                        <dd className="mt-0.5 text-sm text-white/85">{copy.text11}</dd>
                      </div>
                    </dl>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-white/85">
                    {pkg.description}
                  </p>

                  <ul className="mt-4 grid gap-1.5 sm:grid-cols-2">
                    {pkg.features.slice(0, 4).map((feature) => (
                      <li
                        key={feature}
                        className="flex items-start gap-1.5 text-sm leading-relaxed text-white/85"
                      >
                        <Check className="mt-0.5 h-3 w-3 flex-none text-white/85" />
                        {feature}
                      </li>
                    ))}
                  </ul>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3.5">
                    <p className="text-[13px] uppercase tracking-[0.06em] text-white/85">
                      {pkg.format}
                    </p>
                    <button
                      type="button"
                      onClick={() => onBook(pkg)}
                      className="inline-flex items-center gap-1.5 border border-white/25 px-4 py-2.5 text-[13px] font-bold uppercase tracking-[0.06em] text-white transition-colors hover:border-white hover:bg-white hover:text-[#080808]"
                    >{copy.bookConsultation} <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <CoachCalendar
          bookingPackage={packages[0]}
          availability={availability}
          loading={availabilityLoading}
          error={availabilityError}
          onRetry={onRetryAvailability}
          onBook={onBook}
        />
      </div>
    </div>
  );
}

function CoachCalendar({ bookingPackage, availability, loading, error, onRetry, onBook }: {
  bookingPackage: TrainingPackage;
  availability: CoachAvailability;
  loading: boolean;
  error: string;
  onRetry: () => void;
  onBook: (pkg: TrainingPackage, slot?: TrainingSlot) => void;
}) {
  const { content } = useSiteContent();
  const copy = content.pages.Consultation;
  const [selected, setSelected] = useState('');
  const day = availability.find(item => item.date === selected) ?? availability[0];
  const saketh = bookingPackage?.coachId === 'saketh';

  return (
    <section id={saketh ? 'saketh-availability' : 'consultation-availability'} className="scroll-mt-24">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-serif text-2xl">{copy.liveAvailability}</h3>
        <span className="flex items-center gap-2 text-sm text-white/85"><Clock3 size={15}/>{copy.timesInIST}</span>
      </div>
      <div className="mt-3 text-[13px] leading-relaxed text-white/85" aria-live="polite">
        {loading ? (
          <div aria-busy="true">
            <LoadingLabel label={copy.loadingConsultationAvailability} />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : error ? (
          <div role="alert">
            <p>{error}</p>
            <button onClick={onRetry} className="min-h-11 font-medium text-orange-300 underline">{copy.retryAvailability}</button>
          </div>
        ) : !day ? (
          <p>{saketh ? copy.noPublishedSlotsInTheAlt : copy.noPublishedSlotsInThe}</p>
        ) : (
          <>
            <p>{copy.publishedSlotsForTheNext}</p>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label="Available dates">
              {availability.map(({ date, slots }) => (
                <button key={date} aria-pressed={day.date === date} onClick={() => setSelected(date)}
                  className="rounded-lg border border-white/15 p-2 text-white hover:border-orange-300 aria-pressed:border-orange-300 aria-pressed:bg-orange-300/10 aria-pressed:text-orange-200">
                  <span className="block font-semibold">{formatTrainingDate(date)}</span>
                  <span className="text-sm opacity-80">{slots.length} {copy.open} {slots.length === 1 ? 'time' : 'times'}</span>
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={formatTrainingDate(day.date)}>
              {day.slots.map(slot => (
                <button key={slot.id} disabled={!bookingPackage} onClick={() => onBook(bookingPackage, slot)}
                  className="min-h-11 rounded-lg border border-white/20 px-4 font-medium text-white transition-colors hover:bg-orange-300 hover:text-black">
                  {formatTrainingTime(slot.time)}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 text-sm font-medium text-orange-300">
        {bookingPackage && (
          <button onClick={() => onBook(bookingPackage)} className="flex min-h-11 items-center gap-2 hover:underline">
            <CalendarDays size={16}/>{copy.openTheFullCalendar}<ArrowRight size={15}/>
          </button>
        )}
        {!loading && (!day || error) && content.contact.email && (
          <a className="flex min-h-11 items-center gap-2 hover:underline"
            href={`mailto:${content.contact.email}?subject=${encodeURIComponent('Consultation availability with ' + (saketh ? copy.sakethKrishna : copy.akash))}`}>
            <Mail size={16}/>{copy.askAboutDates}
          </a>
        )}
      </div>
      <p className="mt-2 border-t border-white/10 pt-4 text-[13px] leading-relaxed text-white/85">
        {saketh ? copy.theFeeFeeIsCredited : copy.theFeeConsultationFeeIs}
      </p>
    </section>
  );
}

function SakethPanel({
  selected,
  onSelect,
  dietPlans,
  coachingPlans,
  consultations,
  courses,
  isCatalogLoading,
  canBuyDiet,
  canBuyCoaching,
  canBuyConsultations,
  canBuyCourses,
  availability,
  availabilityLoading,
  availabilityError,
  onRetryAvailability,
  onAdd,
  onBook,
  onNavigate,
}: {
  selected: ServiceId[];
  onSelect: (ids: ServiceId[]) => void;
  dietPlans: DietPlan[];
  coachingPlans: CoachingPlan[];
  consultations: Consultation[];
  courses: Course[];
  isCatalogLoading?: boolean;
  canBuyDiet: boolean;
  canBuyCoaching: boolean;
  canBuyConsultations: boolean;
  canBuyCourses: boolean;
  availability: CoachAvailability;
  availabilityLoading: boolean;
  availabilityError: string;
  onRetryAvailability: () => void;
  onAdd: (product: PurchasableProduct) => void;
  onBook: (trainingPackage: TrainingPackage, slot?: TrainingSlot) => void;
  onNavigate: (tab: ActiveTab) => void;
}) {
  const { content } = useSiteContent();
  const copy = content.pages.Consultation;
  const allSelected = selected.length === serviceIds.length;
  const [expanded, setExpanded] = useState('');
  const call = SAKETH_CONSULTATION_PACKAGE;
  const groups = [
    {
      id: 'diet', title: copy.dietPlans, summary: copy.dietSummary,
      items: dietPlans.map(plan => ({ product: dietPlanToProduct(plan), description: plan.description, duration: plan.period, features: [] })),
      canBuy: canBuyDiet,
    },
    {
      id: 'coaching', title: copy.coachingTitle, summary: copy.coachingSummary,
      items: coachingPlans.map(plan => ({ product: coachingPlanToProduct(plan), description: plan.description, duration: plan.duration, features: plan.features ?? [] })),
      canBuy: canBuyCoaching,
    },
    {
      id: 'sessions', title: copy.sessionTitle, summary: copy.sessionSummary,
      items: consultations.map(item => ({ product: consultationToProduct(item), description: item.description, duration: item.duration, features: [] })),
      canBuy: canBuyConsultations,
    },
    {
      id: 'learn', title: copy.learningTitle, summary: copy.learningSummary,
      items: courses.map(course => ({ product: courseToProduct(course), description: course.description, duration: copy.oneTimePaymentLifetimeAccess, features: course.features ?? [] })),
      canBuy: canBuyCourses,
    },
    {
      id: 'business', title: copy.businessTitle, summary: copy.menuEngineeringRecipeDevelopmentAnd,
      items: [], canBuy: false,
    },
  ] as const;
  const projects = [
    [copy.restaurantConsulting, copy.starting10000, copy.menuEngineeringRecipeDevelopmentHealthy],
    [copy.recipeDevelopment, copy.text300015000Per, copy.healthyRecipesAirFryerRecipes],
  ];

  return (
    <div>
      <section className="border-b border-white/10 bg-gradient-to-br from-[#291c15] to-[#101010] p-5 md:p-7">
        <p className="text-sm font-semibold tracking-wider text-orange-300">{copy.founderNutritionFood}</p>
        <h2 className="mt-3 font-serif text-3xl leading-tight md:text-4xl">{copy.bookACallWithSaketh}</h2>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/85">
          <span className="flex items-center gap-2"><Video size={16} />{call.sessions}</span>
          <span className="flex items-center gap-2"><Clock3 size={16} />{call.duration}</span>
          <strong className="text-lg text-orange-200">₹{content.consultationFee.toLocaleString('en-IN')}</strong>
        </div>
        <p className="mt-4 max-w-prose text-sm leading-6 text-white/80">{copy.callSummary}</p>
      </section>

      <section className="border-t border-white/10 p-5 md:p-7">
        <h3 className="font-serif text-2xl">{copy.servicesHeading}</h3>
        <p className="mt-2 text-sm leading-6 text-white/85">{copy.servicesNote}</p>
        <div className="mt-3 flex items-center justify-between border-b border-white/15">
          <label className="flex min-h-12 cursor-pointer items-center gap-3 text-sm font-semibold">
            <input type="checkbox" className="size-5 accent-orange-400" checked={allSelected}
              ref={node => { if (node) node.indeterminate = selected.length > 0 && !allSelected; }}
              onChange={event => onSelect(event.target.checked ? [...serviceIds] : [])} />
            {copy.selectAllServices}
          </label>
          <span aria-live="polite" className="text-sm text-orange-200">{selected.length} / {serviceIds.length} selected</span>
        </div>
        <div className="divide-y divide-white/10">
          {groups.map(({ id, title, summary, items, canBuy }) => {
            const open = expanded === id;
            return (
              <div key={id}>
                <div className="flex items-start gap-2">
                  <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 py-4">
                    <input type="checkbox" checked={selected.includes(id)} aria-label={title}
                      className="mt-0.5 size-5 shrink-0 accent-orange-400"
                      onChange={event => onSelect(event.target.checked ? [...selected, id] : selected.filter(key => key !== id))} />
                    <span>
                      <span className={`block text-base font-semibold ${selected.includes(id) ? 'text-orange-200' : ''}`}>{title}</span>
                      <span className="mt-1 block text-[13px] leading-5 text-white/85">{summary}</span>
                    </span>
                  </label>
                  <button type="button" aria-label={`Details for ${title}`} aria-expanded={open} aria-controls={`saketh-${id}`}
                  onClick={event => {
                    setExpanded(open ? '' : id);
                    if (!open && expanded) {
                      const trigger = event.currentTarget;
                      requestAnimationFrame(() => trigger.scrollIntoView({ block: 'nearest' }));
                    }
                  }}
                    className="mt-1.5 flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-lg text-sm text-orange-200 hover:bg-white/10">
                    <span className="inline">{open ? 'Hide' : 'Details'}</span>
                    <ChevronDown size={18} className={open ? 'rotate-180' : ''} />
                  </button>
                </div>
                <div id={`saketh-${id}`} hidden={!open} className="space-y-3 pb-5">
                  {open && (id === 'business' ? (
                    <>
                      {projects.map(([name, price, detail]) => (
                        <article className="rounded-xl bg-white/5 p-4" key={name}>
                          <h4 className="font-semibold">{name}</h4>
                          <p className="mt-1 text-sm text-orange-200">{price}</p>
                          <p className="mt-2 text-sm leading-6 text-white/85">{detail}</p>

                        </article>
                      ))}
                      <button className="flex min-h-11 items-center gap-2 text-sm text-orange-300" onClick={() => onNavigate('services')}>{copy.services}<ArrowRight size={16}/></button>
                    </>
                  ) : isCatalogLoading ? (
                    <Skeleton className="h-24 w-full" />
                  ) : (
                    <>
                      {items.map(({ product, description, duration, features }) => (
                        <article key={product.id} className="rounded-xl border border-white/10 bg-white/[0.035] p-4">
                          <h4 className="font-semibold">{product.title}</h4>
                          {duration && <p className="mt-1 text-sm text-orange-200">{duration}</p>}
                          <p className="mt-2 text-sm leading-6 text-white/85">{description}</p>
                          {features.length > 0 && <ul className="mt-3 space-y-2">
                            {features.map(feature => <li key={feature} className="flex gap-2 text-[13px] text-white/85">
                              <Check size={15} className="mt-0.5 shrink-0 text-orange-300"/>{feature}
                            </li>)}
                          </ul>}
                          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                            <strong>₹{product.price.toLocaleString('en-IN')}</strong>
                            {canBuy && (
                              <button className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/25 px-4 text-sm hover:bg-white/10"
                                onClick={() => onAdd(product)} aria-label={`${copy.addToCart} · ${product.title}`}>
                                <ShoppingBag size={15}/>{copy.addToCart}
                              </button>
                            )}
                          </div>
                        </article>
                      ))}
                      {id === 'learn' && <button className="flex min-h-11 items-center gap-2 text-sm text-orange-300" onClick={() => onNavigate('cookbooks')}>{copy.theCookbookLibrary}<ArrowRight size={16}/></button>}
                    </>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        <button onClick={() => onBook(call)}
          className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-lg bg-[#ff985e] px-6 text-sm font-semibold text-black transition-colors hover:bg-orange-200 sm:w-auto">
          {copy.bookConsultation}<ArrowUpRight size={17} />
        </button>
      </section>
      <div className="p-5 md:p-7">
        <CoachCalendar bookingPackage={call} availability={availability} loading={availabilityLoading}
          error={availabilityError} onRetry={onRetryAvailability} onBook={onBook} />
      </div>

    </div>
  );
}

export default function ConsultationView({
  onNavigate,
  dietPlans,
  coachingPlans,
  consultations,
  courses,
  isSignedIn,
  onLogin,
  onAddToCart,
  userName,
  userEmail,
  isDemo,
  isCatalogLoading,
  onPreviewBooking,
}: ConsultationViewProps) {
  const { content } = useSiteContent();
  const copy = content.pages.Consultation;
  const [coach, setCoach] = useState<CoachId>('saketh');
  const [packages, setPackages] = useState<TrainingPackage[]>(TRAINING_PACKAGES);
  const [packagesLoading, setPackagesLoading] = useState(!isDemo);
  const [availability, setAvailability] = useState<TrainingSlot[]>([]);
  const [availabilityLoading, setAvailabilityLoading] = useState(true);
  const [availabilityError, setAvailabilityError] = useState('');
  const [availabilityRefresh, setAvailabilityRefresh] = useState(0);
  const [interests, setInterests] = useState<ServiceId[]>([]);
  const [booking, setBooking] = useState<{
    trainingPackage: TrainingPackage;
    slot?: TrainingSlot;
  } | null>(null);

  const loadPackages = useCallback(async () => {
    if (isDemo) {
      setPackages(TRAINING_PACKAGES);
      setPackagesLoading(false);
      return;
    }
    setPackagesLoading(true);
    try {
      const { data, error } = await supabase
        .from('training_packages')
        .select('*')
        .order('sort_order', { ascending: true });
      if (!error && data?.length) {
        const akashPackages = data
          .map(normalizeTrainingPackage)
          .filter((pkg) => normalizeCoachId(pkg.coachId) === 'akash');
        setPackages(akashPackages.length ? akashPackages : TRAINING_PACKAGES);
      } else {
        setPackages(TRAINING_PACKAGES);
      }
    } catch (error) {
      console.error('Training packages failed to load:', error);
      setPackages(TRAINING_PACKAGES);
    } finally {
      setPackagesLoading(false);
    }
  }, [isDemo]);

  useEffect(() => {
    void loadPackages();
  }, [loadPackages]);

  useEffect(() => {
    const controller = new AbortController();
    const { start, end } = availabilityRange();

    const load = async () => {
      setAvailabilityLoading(true);
      setAvailabilityError('');
      try {
        if (isDemo) {
          const slots = getDemoSlots().filter(
            (slot) =>
              slot.date >= start &&
              slot.date <= end &&
              normalizeCoachId(slot.coachId) === coach
          );
          if (!controller.signal.aborted) setAvailability(slots);
        } else {
          const slots = await fetchTrainingAvailability(
            start,
            end,
            controller.signal,
            coach
          );
          if (!controller.signal.aborted) setAvailability(slots);
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        setAvailability([]);
        setAvailabilityError(
          error instanceof Error
            ? error.message
            : 'Consultation availability could not be loaded. Please retry.'
        );
      } finally {
        if (!controller.signal.aborted) setAvailabilityLoading(false);
      }
    };

    void load();
    return () => controller.abort();
  }, [coach, isDemo, availabilityRefresh]);

  useEffect(() => {
    const refresh = () => setAvailabilityRefresh((key) => key + 1);
    window.addEventListener(TRAINING_UPDATED_EVENT, refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener(TRAINING_UPDATED_EVENT, refresh);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  const groupedAvailability = useMemo(() => {
    const groups = new Map<string, TrainingSlot[]>();
    for (const slot of availability) {
      if (normalizeCoachId(slot.coachId) !== coach) continue;
      if (slot.status !== 'open' || isTrainingSlotPast(slot.date, slot.time)) continue;
      const list = groups.get(slot.date) ?? [];
      list.push(slot);
      groups.set(slot.date, list);
    }
    return [...groups.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(0, 6)
      .map(([date, slots]) => ({
        date,
        slots: [...slots].sort((a, b) => a.time.localeCompare(b.time)),
      }));
  }, [availability, coach]);

  const selectCoach = (id: CoachId) => {
    setCoach(id);
    if (window.matchMedia('(max-width: 1023px)').matches) {
      window.setTimeout(() => {
        document.getElementById('coach-detail')?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      }, 80);
    }
  };

  const addProduct = (product: PurchasableProduct) => {
    onAddToCart(product);
  };

  const openBooking = (trainingPackage: TrainingPackage, slot?: TrainingSlot) => {
    if (onPreviewBooking) return onPreviewBooking();
    setBooking({ trainingPackage, slot });
  };

  const closeBooking = () => setBooking(null);

  const changePackage = () => {
    const coachId = normalizeCoachId(booking?.trainingPackage.coachId);
    setBooking(null);
    setCoach(coachId);
    scrollToId(coachId === 'saketh' ? 'coach-detail' : 'consultation-programs');
  };

  const navigateFromBooking = (tab: ActiveTab) => {
    setBooking(null);
    onNavigate(tab);
  };

  return (
    <div className="consultation-page bg-[#080808] text-white">
      <section className="border-b border-white/10">
        <div className="mx-auto max-w-[1440px] px-5 pb-10 pt-28 md:px-8 md:pb-14 md:pt-36 lg:px-10">
          <div className="flex items-center gap-3">
            <span className="h-px w-8 bg-white/40" />
            <p className="text-[13px] font-semibold uppercase tracking-[0.06em] text-white/85">{copy.consultation} </p>
          </div>

          <div className="mt-7 grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8">
              <h1 className="max-w-4xl font-serif text-[clamp(2.1rem,10vw,3.5rem)] md:text-[clamp(2.8rem,6.4vw,5.8rem)] leading-[1.08] tracking-[-0.035em]">{copy.twoCoaches} <br />
                <span className="text-[#ff8c59]">{copy.oneClearNextStep}</span>
              </h1>
            </div>
            <div className="lg:col-span-4">
              <p className="max-w-md text-sm leading-relaxed text-white/85">
                {content.training.intro}
              </p>
              <div className="mt-5 flex flex-col gap-2 sm:flex-row lg:flex-col xl:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    setCoach('saketh');
                    scrollToId('coach-detail');
                  }}
                  className="inline-flex items-center justify-center gap-2 border border-white/25 px-5 py-3 text-[13px] font-bold uppercase tracking-[0.06em] text-white transition-colors hover:border-white hover:bg-white/[0.05]"
                >
                  <ChefHat className="h-3.5 w-3.5" /> {copy.eatWithSaketh} </button>
                <button
                  type="button"
                  onClick={() => {
                    setCoach('akash');
                    scrollToId('coach-detail');
                  }}
                  className="inline-flex items-center justify-center gap-2 bg-white px-5 py-3 text-[13px] font-bold uppercase tracking-[0.06em] text-[#080808] transition-colors hover:bg-[#d4d4d4]"
                >
                  <Dumbbell className="h-3.5 w-3.5" /> {copy.trainWithAkash} </button>
              </div>
            </div>
          </div>

          <dl className="mt-10 grid max-w-3xl grid-cols-2 gap-4 border-t border-white/10 pt-5 sm:grid-cols-4">
            <div>
              <dt className="text-[13px] uppercase tracking-[0.06em] text-white/85">{copy.format}</dt>
              <dd className="mt-1 font-serif text-base md:text-lg">{copy.text11Private}</dd>
            </div>
            <div>
              <dt className="text-[13px] uppercase tracking-[0.06em] text-white/85">{copy.consultationFee}</dt>
              <dd className="mt-1 font-serif text-base md:text-lg">₹{content.consultationFee}</dd>
            </div>
            <div>
              <dt className="text-[13px] uppercase tracking-[0.06em] text-white/85">{copy.credit}</dt>
              <dd className="mt-1 font-serif text-base md:text-lg">{copy.firstMembership}</dd>
            </div>
            <div>
              <dt className="text-[13px] uppercase tracking-[0.06em] text-white/85">{copy.calendar}</dt>
              <dd className="mt-1 font-serif text-base md:text-lg">{copy.istLive}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section id="consultation-coaches" className="scroll-mt-24">
        <div className="mx-auto max-w-[1440px] px-5 py-10 md:px-8 md:py-14 lg:px-10">
          <div className="mb-7 flex flex-col gap-3 border-b border-white/10 pb-5 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-[13px] font-semibold uppercase tracking-[0.06em] text-white/85">{copy.meetYourCoaches} </p>
              <h2 className="mt-2 font-serif text-2xl leading-tight md:text-4xl">{copy.pickASpecialist} </h2>
            </div>
            <p className="max-w-xs text-sm leading-relaxed text-white/85">{copy.trainingAndNutritionWorkBetter} </p>
          </div>

          <div className="grid gap-5 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:items-start">
            <div className="grid min-w-0 gap-4">
              <CoachCard
                id="saketh"
                active={coach === 'saketh'}
                onSelect={selectCoach}
                image={content.global.sakethImage || content.global.storyImage}
                eyebrow={copy.founderNutritionFood}
                name={copy.sakethKrishna}
                focus={copy.cookbooksRecipesDietPlansAnd}
                tags={[copy.dietPlans, copy.cookbooks, copy.recipeDevelopment]}
                meta={copy.servicesFoodProjects}
              />
              <CoachCard
                id="akash"
                active={coach === 'akash'}
                onSelect={selectCoach}
                image={content.global.akashImage}
                eyebrow={copy.trainingPerformance}
                name={copy.akash}
                focus={copy.text11TrainingAndTraining}
                tags={[copy.foundation, copy.performance, copy.elite11]}
                meta={copy.programmesCalendar}
              />
            </div>

            <div
              id="coach-detail"
              className="scroll-mt-24 border border-white/15 bg-[#0b0b0b]"
            >
              {coach === 'akash' ? (
                <AkashPanel
                  packages={packages}
                  packagesLoading={packagesLoading}
                  availability={groupedAvailability}
                  availabilityLoading={availabilityLoading}
                  availabilityError={availabilityError}
                  onRetryAvailability={() => setAvailabilityRefresh((key) => key + 1)}
                  onBook={openBooking}
                  contentNote={content.training.packagesBody}
                />
              ) : (
                <SakethPanel
                  selected={interests}
                  onSelect={setInterests}
                  dietPlans={dietPlans.length ? dietPlans : DIET_PLANS}
                  coachingPlans={coachingPlans.length ? coachingPlans : COACHING_PLANS}
                  consultations={consultations.length ? consultations : CONSULTATIONS}
                  courses={courses.length ? courses : COURSES}
                  isCatalogLoading={isCatalogLoading}
                  canBuyDiet={dietPlans.length > 0}
                  canBuyCoaching={coachingPlans.length > 0}
                  canBuyConsultations={consultations.length > 0}
                  canBuyCourses={courses.length > 0}
                  availability={groupedAvailability}
                  availabilityLoading={availabilityLoading}
                  availabilityError={availabilityError}
                  onRetryAvailability={() => setAvailabilityRefresh((key) => key + 1)}
                  onAdd={addProduct}
                  onBook={openBooking}
                  onNavigate={onNavigate}
                />
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-white/10 bg-[#0b0b0b]">
        <div className="mx-auto grid max-w-[1440px] gap-8 px-5 py-12 md:px-8 md:py-16 lg:grid-cols-12 lg:px-10">
          <div className="lg:col-span-5">
            <p className="text-[13px] font-semibold uppercase tracking-[0.06em] text-white/85">
              {content.training.depositTitle}
            </p>
            <h2 className="mt-3 max-w-md font-serif text-3xl leading-tight tracking-tight md:text-4xl">{copy.oneCallAClearStarting} </h2>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/85">
              {content.training.depositNote}
            </p>
          </div>
          <div className="grid gap-px overflow-hidden border border-white/10 bg-white/10 sm:grid-cols-3 lg:col-span-7">
            {[
              [copy.attend, copy.membershipCredit, copy.applyTheFeeFeeTo],
              [copy.cancel, copy.nonRefundable, copy.cancellingReleasesTheSlotBut],
              [copy.noShow, copy.nonRefundable, copy.aMissedCallIsTreated],
            ].map(([title, status, body], index) => (
              <div key={title} className="bg-[#080808] p-5 md:p-6">
                <span className="font-mono text-[13px] tracking-[0.06em] text-white/85">{copy.text0}{index + 1}
                </span>
                <h3 className="mt-5 font-serif text-2xl">{title}</h3>
                <p
                  className={`mt-1 text-[13px] font-semibold uppercase tracking-[0.06em] ${
                    index === 0 ? 'text-white' : 'text-white/85'
                  }`}
                >
                  {status}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-white/85">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-6 px-5 py-12 md:flex-row md:items-center md:px-8 md:py-16 lg:px-10">
        <div>
          <p className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.06em] text-white/85">
            <Sparkles className="h-3.5 w-3.5" /> {copy.readyWhenYouAre} </p>
          <h2 className="mt-3 max-w-2xl font-serif text-3xl leading-tight tracking-tight md:text-4xl">{copy.startWithTheCoachWho} </h2>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => {
              setCoach('akash');
              scrollToId('coach-detail');
            }}
            className="inline-flex items-center justify-center gap-2 bg-white px-5 py-3.5 text-[13px] font-bold uppercase tracking-[0.06em] text-[#080808] transition-colors hover:bg-[#d4d4d4]"
          >
            <Dumbbell className="h-3.5 w-3.5" /> {copy.bookTraining} </button>
          <button
            type="button"
            onClick={() => {
              setCoach('saketh');
              scrollToId('coach-detail');
            }}
            className="inline-flex items-center justify-center gap-2 border border-white/25 px-5 py-3.5 text-[13px] font-bold uppercase tracking-[0.06em] text-white transition-colors hover:border-white hover:bg-white/[0.05]"
          >
            <ChefHat className="h-3.5 w-3.5" /> {copy.exploreNutrition} </button>
        </div>
      </section>

      {booking && (
        <TrainingBookingDialog
          key={`${booking.trainingPackage.id}-${booking.slot?.id ?? 'calendar'}`}
          serviceInterests={booking.trainingPackage.coachId === 'saketh' ? serviceIds.filter(id => interests.includes(id)) : undefined}
          trainingPackage={booking.trainingPackage}
          initialSlot={booking.slot}
          userName={userName}
          userEmail={userEmail}
          isDemo={isDemo}
          onClose={closeBooking}
          onChangePackage={changePackage}
          onNavigate={navigateFromBooking}
        />
      )}
    </div>
  );
}
