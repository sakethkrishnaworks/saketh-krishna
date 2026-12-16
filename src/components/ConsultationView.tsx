'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Check,
  ChefHat,
  Clock3,
  Dumbbell,
  Mail,
  ShoppingBag,
  Sparkles,
  Store,
  Utensils,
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
  const end = new Date(start.getTime() + 40 * 86_400_000);
  return { start: toLocalDateString(start), end: toLocalDateString(end) };
}

function SectionHeading({
  index,
  title,
  body,
  bodySize = 'text-[11px]',
}: {
  index: string;
  title: string;
  body?: string;
  bodySize?: 'text-[11px]' | 'text-[13px]';
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 border-b border-white/10 pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-white/35">
          {index}
        </p>
        <h3 className="mt-2 font-serif text-2xl leading-tight md:text-3xl">{title}</h3>
      </div>
      {body && <p className={`max-w-xs ${bodySize} leading-relaxed text-white/40`}>{body}</p>}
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
          className={`absolute left-4 bottom-4 border px-2.5 py-1 text-[8px] font-bold uppercase tracking-[0.18em] backdrop-blur-sm ${
            active
              ? 'border-[#ff6b2c] bg-[#ff6b2c] text-[#080808]'
              : 'border-white/25 bg-[#080808]/55 text-white/80'
          }`}
        >
          {active ? 'Viewing' : 'View profile'}
        </span>
        <span className="absolute right-4 bottom-4 font-mono text-[9px] tracking-[0.2em] text-white/65">
          {id === 'akash' ? '02 / TRAINING' : '01 / NUTRITION'}
        </span>
      </div>

      <div className="p-5 md:p-6">
        <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/40">
          {eyebrow}
        </p>
        <h2 className="mt-2 font-serif text-3xl leading-none md:text-4xl">
          {name}
          <span className={active ? 'text-[#ff6b2c]' : 'text-white/35'}>.</span>
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-white/60">{focus}</p>
        <ul className="mt-4 flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <li
              key={tag}
              className="border border-white/15 px-2 py-1 text-[8px] font-semibold uppercase tracking-[0.12em] text-white/55"
            >
              {tag}
            </li>
          ))}
        </ul>
        <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/10 pt-4">
          <span className="text-[9px] uppercase tracking-[0.16em] text-white/35">{meta}</span>
          <span
            className={`inline-flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.16em] ${
              active ? 'text-[#ff9b73]' : 'text-white/65'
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
  const firstPackage = packages[0];

  return (
    <div>
      <div className="border-b border-white/10 p-5 md:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-[#ff996c]">{copy.trainingPerformance} </p>
            <h2 className="mt-2 font-serif text-3xl leading-none md:text-4xl">{copy.akash}<span className="text-[#ff6b2c]">.</span>
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-white/55">{copy.text11TrainingTrainingConsultations} </p>
          </div>
          <span className="inline-flex items-center gap-1.5 border border-white/15 px-2.5 py-1.5 text-[8px] font-semibold uppercase tracking-[0.16em] text-white/55">
            <CalendarDays className="h-3 w-3" /> {copy.timesInIST} </span>
        </div>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/50">{copy.naturalBodybuildingAthleteAndFitness} </p>
        <ul className="mt-4 flex flex-wrap gap-1.5">
          {[copy.personalisedProgramming, copy.strengthPhysique, copy.techniqueProgression].map(
            (item) => (
              <li
                key={item}
                className="border border-white/15 px-2.5 py-1 text-[8px] font-semibold uppercase tracking-[0.12em] text-white/50"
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
                          <span className="bg-white px-2 py-0.5 text-[7px] font-bold uppercase tracking-[0.14em] text-[#080808]">
                            {pkg.badge}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[9px] uppercase tracking-[0.16em] text-white/40">
                        {pkg.tagline}
                      </p>
                    </div>
                    <dl className="grid grid-cols-3 gap-3 text-right">
                      <div>
                        <dt className="text-[7px] uppercase tracking-[0.14em] text-white/30">{copy.length} </dt>
                        <dd className="mt-0.5 text-[10px] text-white/75">{pkg.duration}</dd>
                      </div>
                      <div>
                        <dt className="text-[7px] uppercase tracking-[0.14em] text-white/30">{copy.sessions} </dt>
                        <dd className="mt-0.5 text-[10px] text-white/75">
                          {pkg.sessions.replace(' / ', '/')}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[7px] uppercase tracking-[0.14em] text-white/30">{copy.format} </dt>
                        <dd className="mt-0.5 text-[10px] text-white/75">{copy.text11}</dd>
                      </div>
                    </dl>
                  </div>

                  <p className="mt-3 text-[11px] leading-relaxed text-white/50">
                    {pkg.description}
                  </p>

                  <ul className="mt-4 grid gap-1.5 sm:grid-cols-2">
                    {pkg.features.slice(0, 4).map((feature) => (
                      <li
                        key={feature}
                        className="flex items-start gap-1.5 text-[10px] leading-relaxed text-white/55"
                      >
                        <Check className="mt-0.5 h-3 w-3 flex-none text-white/60" />
                        {feature}
                      </li>
                    ))}
                  </ul>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3.5">
                    <p className="text-[8px] uppercase tracking-[0.16em] text-white/35">
                      {pkg.format}
                    </p>
                    <button
                      type="button"
                      onClick={() => onBook(pkg)}
                      className="inline-flex items-center gap-1.5 border border-white/25 px-4 py-2.5 text-[9px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:border-white hover:bg-white hover:text-[#080808]"
                    >{copy.bookConsultation} <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section id="consultation-availability" className="scroll-mt-24">
          <SectionHeading
            index="02 — Calendar"
            title={copy.liveAvailability}
            body={copy.publishedSlotsForTheNext}
            bodySize="text-[13px]"
          />

          {availabilityLoading ? (
            <div className="space-y-2" aria-busy="true">
              <LoadingLabel label={copy.loadingConsultationAvailability} />
              {[0, 1, 2].map((key) => (
                <Skeleton key={key} className="h-14 w-full" />
              ))}
            </div>
          ) : availabilityError ? (
            <div className="border border-white/15 bg-[#080808] p-4">
              <p className="text-[11px] leading-relaxed text-white/55">{availabilityError}</p>
              <button
                type="button"
                onClick={onRetryAvailability}
                className="mt-3 inline-flex items-center gap-1.5 border border-white/25 px-3 py-2 text-[9px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:border-white hover:bg-white hover:text-[#080808]"
              >{copy.retryAvailability} </button>
            </div>
          ) : availability.length === 0 ? (
            <div className="border border-white/10 bg-[#080808] p-4">
              <p className="text-[11px] leading-relaxed text-white/50">{copy.noPublishedSlotsInThe} </p>
              {firstPackage && (
                <button
                  type="button"
                  onClick={() => onBook(firstPackage)}
                  className="mt-3 inline-flex items-center gap-1.5 border border-white/25 px-3 py-2 text-[9px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:border-white hover:bg-white hover:text-[#080808]"
                >{copy.openTheFullCalendar} <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="space-y-2">
                {availability.map(({ date, slots }) => (
                  <div
                    key={date}
                    className="flex flex-col gap-2 border border-white/10 bg-[#080808] p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <CalendarDays className="h-4 w-4 flex-none text-white/35" />
                      <div>
                        <p className="text-[11px] font-semibold text-white/80">
                          {formatTrainingDate(date)}
                        </p>
                        <p className="text-[8px] uppercase tracking-[0.14em] text-white/35">
                          {slots.length} {copy.open} {slots.length === 1 ? 'time' : 'times'}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5 sm:justify-end">
                      {slots.map((slot) => (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => onBook(firstPackage ?? packages[0], slot)}
                          className="border border-white/20 px-2.5 py-1.5 font-mono text-[9px] text-white/65 transition-colors hover:border-[#ff6b2c] hover:bg-[#ff6b2c] hover:text-[#080808]"
                        >
                          {formatTrainingTime(slot.time)}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              {firstPackage && (
                <button
                  type="button"
                  onClick={() => onBook(firstPackage)}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 border border-white/25 px-4 py-3 text-[9px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:border-white hover:bg-white hover:text-[#080808]"
                >{copy.openTheFullCalendar} <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              )}
            </>
          )}

          <p className="mt-4 flex items-start gap-2 border border-white/10 bg-white/[0.02] p-3 text-[10px] leading-relaxed text-white/45">
            <Clock3 className="mt-0.5 h-3.5 w-3.5 flex-none text-white/35" />{copy.theFeeConsultationFeeIs} </p>
        </section>
      </div>
    </div>
  );
}

function SakethPanel({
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
  const mailto = (subject: string) => `mailto:${content.contact.email}?subject=${encodeURIComponent(subject)}`;
  const [showDiets, setShowDiets] = useState(false);
  const course = courses[0];

  return (
    <div>
      <div className="border-b border-white/10 p-5 md:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-[#ff996c]">{copy.founderNutritionFood} </p>
            <h2 className="mt-2 font-serif text-3xl leading-none md:text-4xl">{copy.sakethKrishna}<span className="text-[#ff6b2c]">.</span>
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-white/55">{copy.cookbooksRecipesDietPlans} </p>
          </div>
          <span className="inline-flex items-center gap-1.5 border border-white/15 px-2.5 py-1.5 text-[8px] font-semibold uppercase tracking-[0.16em] text-white/55">
            <ChefHat className="h-3 w-3" /> {copy.kitchenFirst} </span>
        </div>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/50">{copy.founderNutritionistChefAndMeal} </p>
        <ul className="mt-4 flex flex-wrap gap-1.5">
          {[copy.highProteinRecipes, copy.practicalNutrition, copy.mealPrepSystems].map((item) => (
            <li
              key={item}
              className="border border-white/15 px-2.5 py-1 text-[8px] font-semibold uppercase tracking-[0.12em] text-white/50"
            >
              {item}
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-8 p-5 md:p-7">
        <section>
          <SectionHeading
            index="01 — Diet plans"
            title={copy.foodBuiltAroundYourGoal}
            body={copy.fatLossMuscleGainPCOS}
          />
          <div className="flex flex-wrap gap-1.5">
            {copy.dietGoals.split('\n').filter(Boolean).map((goal) => (
              <span
                key={goal}
                className="border border-white/12 bg-[#080808] px-2.5 py-1.5 text-[8px] uppercase tracking-[0.1em] text-white/55"
              >
                {goal}
              </span>
            ))}
          </div>
          {isCatalogLoading ? (
            <div className="mt-4 space-y-2" aria-busy="true">
              <LoadingLabel label={copy.loadingDietPlans} />
              {[0, 1].map((key) => (
                <Skeleton key={key} className="h-12 w-full" />
              ))}
            </div>
          ) : dietPlans.length > 0 ? (
            <>
              <button
                type="button"
                onClick={() => setShowDiets((open) => !open)}
                aria-expanded={showDiets}
                className="mt-4 flex w-full items-center justify-between border border-white/20 px-4 py-3 text-[9px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:border-white hover:bg-white hover:text-[#080808]"
              >
                {showDiets ? 'Hide the plan list' : `Browse ${dietPlans.length} diet plans`}
                <ArrowRight
                  className={`h-3.5 w-3.5 transition-transform ${
                    showDiets ? 'rotate-90' : ''
                  }`}
                />
              </button>
              {showDiets && (
                <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  {dietPlans.map((plan) => (
                    <article
                      key={plan.id}
                      className="flex items-center justify-between gap-2 border border-white/10 bg-[#080808] px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[11px] text-white/75">{plan.title}</p>
                        {plan.badge && (
                          <p className="mt-0.5 text-[7px] uppercase tracking-[0.14em] text-white/35">
                            {plan.badge}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-none items-center gap-2">
                        <span className="font-mono text-[10px] text-white/55">
                          ₹{plan.price.toLocaleString('en-IN')}
                        </span>
                        {canBuyDiet ? (
                          <button
                            type="button"
                            onClick={() => onAdd(dietPlanToProduct(plan))}
                            aria-label={`Add ${plan.title} to cart`}
                            className="flex h-7 w-7 items-center justify-center bg-white text-[#080808] transition-colors hover:bg-[#d4d4d4]"
                          >
                            <ShoppingBag className="h-3 w-3" />
                          </button>
                        ) : (
                          <a
                            href={mailto(`Diet plan enquiry: ${plan.title}`)}
                            aria-label={`Enquire about ${plan.title}`}
                            className="flex h-7 w-7 items-center justify-center border border-white/20 text-white/60 transition-colors hover:border-white hover:text-white"
                          >
                            <Mail className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="mt-4 text-[11px] text-white/45">{copy.dietPlansWillAppearHere} </p>
          )}
        </section>

        <section>
          <SectionHeading
            index="02 — 1:1 nutrition coaching"
            title={copy.weeklySupportRealFood}
            body={copy.everyTierIncludesWeeklyCheck}
          />
          {isCatalogLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            <div className="grid gap-2.5 xl:grid-cols-3">
              {coachingPlans.map((plan) => (
                <article
                  key={plan.id}
                  className="flex flex-col border border-white/10 bg-[#080808] p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[8px] font-semibold uppercase tracking-[0.18em] text-white/35">
                      {plan.duration}
                    </p>
                    {plan.badge && (
                      <span className="bg-white px-1.5 py-0.5 text-[7px] font-bold uppercase tracking-[0.12em] text-[#080808]">
                        {plan.badge}
                      </span>
                    )}
                  </div>
                  <h4 className="mt-3 font-serif text-xl leading-tight">{plan.title}</h4>
                  <p className="mt-1 font-serif text-2xl">₹{plan.price.toLocaleString('en-IN')}</p>
                  <p className="mt-2 line-clamp-3 text-[10px] leading-relaxed text-white/45">
                    {plan.description}
                  </p>
                  {canBuyCoaching ? (
                    <button
                      type="button"
                      onClick={() => onAdd(coachingPlanToProduct(plan))}
                      className="mt-auto inline-flex items-center justify-center gap-1.5 border border-white/20 px-3 py-2.5 text-[8px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:border-white hover:bg-white hover:text-[#080808]"
                    >
                      <ShoppingBag className="h-3 w-3" /> {copy.addToCart} </button>
                  ) : (
                    <a
                      href={mailto(`Nutrition coaching enquiry: ${plan.title}`)}
                      className="mt-auto inline-flex items-center justify-center gap-1.5 border border-white/20 px-3 py-2.5 text-[8px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:border-white hover:bg-white hover:text-[#080808]"
                    >
                      <Mail className="h-3 w-3" /> {copy.enquire} </a>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        <section>
          <SectionHeading
            index="03 — Single consultations"
            title={copy.oneFocusedSession}
            body={copy.nutritionHealthyCookingMealPrep}
          />
          {isCatalogLoading ? (
            <Skeleton className="h-36 w-full" />
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {consultations.map((item) => (
                <article
                  key={item.id}
                  className="flex items-start justify-between gap-3 border border-white/10 bg-[#080808] p-3.5"
                >
                  <div className="min-w-0">
                    <p className="text-[8px] uppercase tracking-[0.14em] text-white/35">
                      {item.duration} {copy.text11Alt} </p>
                    <h4 className="mt-1 text-[12px] font-semibold leading-snug text-white/85">
                      {item.title}
                    </h4>
                    <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-white/40">
                      {item.description}
                    </p>
                  </div>
                  <div className="flex flex-none flex-col items-end gap-2">
                    <span className="font-mono text-[10px] text-white/65">
                      ₹{item.price.toLocaleString('en-IN')}
                    </span>
                    {canBuyConsultations ? (
                      <button
                        type="button"
                        onClick={() => onAdd(consultationToProduct(item))}
                        aria-label={`Add ${item.title} to cart`}
                        className="flex h-7 w-7 items-center justify-center bg-white text-[#080808] transition-colors hover:bg-[#d4d4d4]"
                      >
                        <ShoppingBag className="h-3 w-3" />
                      </button>
                    ) : (
                      <a
                        href={mailto(`Consultation enquiry: ${item.title}`)}
                        aria-label={`Enquire about ${item.title}`}
                        className="flex h-7 w-7 items-center justify-center border border-white/20 text-white/60 transition-colors hover:border-white hover:text-white"
                      >
                        <Mail className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section id="saketh-availability">
          <SectionHeading
            index="04 — Consultation calendar"
            title={copy.bookACallWithSaketh}
            body={copy.a30MinuteVideoConsultation}
          />
          {availabilityLoading ? (
            <div className="space-y-2" aria-busy="true">
              <LoadingLabel label={copy.loadingSakethSConsultationCalendar} />
              {[0, 1, 2].map((key) => (
                <Skeleton key={key} className="h-14 w-full" />
              ))}
            </div>
          ) : availabilityError ? (
            <div className="border border-white/15 bg-[#080808] p-4">
              <p className="text-[11px] leading-relaxed text-white/55">{availabilityError}</p>
              <button
                type="button"
                onClick={onRetryAvailability}
                className="mt-3 inline-flex items-center gap-1.5 border border-white/25 px-3 py-2 text-[9px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:border-white hover:bg-white hover:text-[#080808]"
              >{copy.retryAvailability} </button>
            </div>
          ) : availability.length === 0 ? (
            <div className="border border-white/10 bg-[#080808] p-4">
              <p className="text-[11px] leading-relaxed text-white/50">{copy.noPublishedSlotsInTheAlt} </p>
              <button
                type="button"
                onClick={() => onBook(SAKETH_CONSULTATION_PACKAGE)}
                className="mt-3 inline-flex items-center gap-1.5 border border-white/25 px-3 py-2 text-[9px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:border-white hover:bg-white hover:text-[#080808]"
              >{copy.openTheFullCalendar} <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                {availability.map(({ date, slots }) => (
                  <div
                    key={date}
                    className="flex flex-col gap-2 border border-white/10 bg-[#080808] p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <CalendarDays className="h-4 w-4 flex-none text-white/35" />
                      <div>
                        <p className="text-[11px] font-semibold text-white/80">
                          {formatTrainingDate(date)}
                        </p>
                        <p className="text-[8px] uppercase tracking-[0.14em] text-white/35">
                          {slots.length} {copy.open} {slots.length === 1 ? 'time' : 'times'}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5 sm:justify-end">
                      {slots.map((slot) => (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => onBook(SAKETH_CONSULTATION_PACKAGE, slot)}
                          className="border border-[#ff6b2c]/40 px-2.5 py-1.5 font-mono text-[9px] text-white/70 transition-colors hover:border-[#ff6b2c] hover:bg-[#ff6b2c] hover:text-[#080808]"
                        >
                          {formatTrainingTime(slot.time)}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onBook(SAKETH_CONSULTATION_PACKAGE)}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 border border-white/25 px-4 py-3 text-[9px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:border-white hover:bg-white hover:text-[#080808]"
              >{copy.openTheFullCalendar} <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </>
          )}
          <p className="mt-4 flex items-start gap-2 border border-white/10 bg-white/[0.02] p-3 text-[10px] leading-relaxed text-white/45">
            <Clock3 className="mt-0.5 h-3.5 w-3.5 flex-none text-white/35" />{copy.theFeeFeeIsCredited} </p>
        </section>

        <section>
          <SectionHeading
            index="05 — Food projects"
            title={copy.forKitchensWithABigger}
            body={copy.menuEngineeringRecipeDevelopmentAnd}
          />
          <div className="grid gap-2.5 sm:grid-cols-2">
            <article className="flex flex-col border border-white/10 bg-[#080808] p-4">
              <Store className="h-4 w-4 text-white/45" />
              <h4 className="mt-3 font-serif text-xl">{copy.restaurantConsulting}</h4>
              <p className="mt-1 text-[10px] uppercase tracking-[0.12em] text-white/35">{copy.starting10000} </p>
              <p className="mt-2 text-[10px] leading-relaxed text-white/45">{copy.menuEngineeringRecipeDevelopmentHealthy} </p>
              <div className="mt-auto flex flex-wrap gap-2 pt-4">
                <a
                  href={mailto('Restaurant consulting enquiry')}
                  className="inline-flex items-center gap-1.5 border border-white/20 px-3 py-2 text-[8px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:border-white hover:bg-white hover:text-[#080808]"
                >
                  <Mail className="h-3 w-3" /> {copy.enquire} </a>
                <button
                  type="button"
                  onClick={() => onNavigate('services')}
                  className="inline-flex items-center gap-1.5 px-1 py-2 text-[8px] font-bold uppercase tracking-[0.14em] text-white/50 transition-colors hover:text-white"
                >{copy.services} <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            </article>
            <article className="flex flex-col border border-white/10 bg-[#080808] p-4">
              <Utensils className="h-4 w-4 text-white/45" />
              <h4 className="mt-3 font-serif text-xl">{copy.recipeDevelopment}</h4>
              <p className="mt-1 text-[10px] uppercase tracking-[0.12em] text-white/35">{copy.text300015000Per} </p>
              <p className="mt-2 text-[10px] leading-relaxed text-white/45">{copy.healthyRecipesAirFryerRecipes} </p>
              <div className="mt-auto flex flex-wrap gap-2 pt-4">
                <a
                  href={mailto('Recipe development enquiry')}
                  className="inline-flex items-center gap-1.5 border border-white/20 px-3 py-2 text-[8px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:border-white hover:bg-white hover:text-[#080808]"
                >
                  <Mail className="h-3 w-3" /> {copy.enquire} </a>
              </div>
            </article>
          </div>
        </section>

        {course && (
          <section>
            <SectionHeading
              index="06 — Learn at your pace"
              title={copy.mealPrepCourse}
              body={copy.aSelfPacedVideoCourse}
            />
            <article className="flex flex-col gap-4 border border-white/10 bg-[#080808] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <Video className="mt-0.5 h-4 w-4 flex-none text-white/45" />
                <div>
                  <h4 className="font-serif text-xl">{course.title}</h4>
                  <p className="mt-1 max-w-md text-[10px] leading-relaxed text-white/45">
                    {course.description}
                  </p>
                  <p className="mt-1 text-[8px] uppercase tracking-[0.14em] text-white/30">{copy.oneTimePaymentLifetimeAccess} </p>
                </div>
              </div>
              <div className="flex flex-none items-center gap-3 sm:flex-col sm:items-end">
                <span className="font-serif text-2xl">₹{course.price.toLocaleString('en-IN')}</span>
                {canBuyCourses ? (
                  <button
                    type="button"
                    onClick={() => onAdd(courseToProduct(course))}
                    className="inline-flex items-center gap-1.5 border border-white/20 px-3 py-2 text-[8px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:border-white hover:bg-white hover:text-[#080808]"
                  >
                    <ShoppingBag className="h-3 w-3" /> {copy.addCourse} </button>
                ) : (
                  <a
                    href={mailto(`Meal prep course enquiry: ${course.title}`)}
                    className="inline-flex items-center gap-1.5 border border-white/20 px-3 py-2 text-[8px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:border-white hover:bg-white hover:text-[#080808]"
                  >
                    <Mail className="h-3 w-3" /> {copy.enquire} </a>
                )}
              </div>
            </article>
          </section>
        )}

        <button
          type="button"
          onClick={() => onNavigate('cookbooks')}
          className="group flex w-full items-center justify-between gap-4 border border-[#ff6b2c]/50 bg-[#ff6b2c]/[0.07] p-4 text-left transition-colors hover:border-[#ff6b2c]"
        >
          <span className="flex items-start gap-3">
            <BookOpen className="mt-0.5 h-4 w-4 flex-none text-[#ff996c]" />
            <span>
              <span className="block font-serif text-xl leading-tight">{copy.theCookbookLibrary} </span>
              <span className="mt-1 block text-[10px] leading-relaxed text-white/45">{copy.highProteinIndianRecipesAir} </span>
            </span>
          </span>
          <span className="inline-flex flex-none items-center gap-1.5 text-[8px] font-bold uppercase tracking-[0.16em] text-[#ff996c]">{copy.browse} <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </button>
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
  }, [availability]);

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
    if (!isSignedIn) {
      onLogin();
      return;
    }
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
    <div className="bg-[#080808] text-white">
      <section className="border-b border-white/10">
        <div className="mx-auto max-w-[1440px] px-5 pb-10 pt-28 md:px-8 md:pb-14 md:pt-36 lg:px-10">
          <div className="flex items-center gap-3">
            <span className="h-px w-8 bg-white/40" />
            <p className="text-[9px] font-semibold uppercase tracking-[0.34em] text-white/50">{copy.consultation} </p>
          </div>

          <div className="mt-7 grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8">
              <h1 className="max-w-4xl font-serif text-[clamp(2.8rem,6.4vw,5.8rem)] leading-[0.95] tracking-[-0.035em]">{copy.twoCoaches} <br />
                <span className="text-[#ff8c59]">{copy.oneClearNextStep}</span>
              </h1>
            </div>
            <div className="lg:col-span-4">
              <p className="max-w-md text-sm leading-relaxed text-white/55">
                {content.training.intro}
              </p>
              <div className="mt-5 flex flex-col gap-2 sm:flex-row lg:flex-col xl:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    setCoach('saketh');
                    scrollToId('coach-detail');
                  }}
                  className="inline-flex items-center justify-center gap-2 border border-white/25 px-5 py-3 text-[9px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:border-white hover:bg-white/[0.05]"
                >
                  <ChefHat className="h-3.5 w-3.5" /> {copy.eatWithSaketh} </button>
                <button
                  type="button"
                  onClick={() => {
                    setCoach('akash');
                    scrollToId('coach-detail');
                  }}
                  className="inline-flex items-center justify-center gap-2 bg-white px-5 py-3 text-[9px] font-bold uppercase tracking-[0.16em] text-[#080808] transition-colors hover:bg-[#d4d4d4]"
                >
                  <Dumbbell className="h-3.5 w-3.5" /> {copy.trainWithAkash} </button>
              </div>
            </div>
          </div>

          <dl className="mt-10 grid max-w-3xl grid-cols-2 gap-4 border-t border-white/10 pt-5 sm:grid-cols-4">
            <div>
              <dt className="text-[8px] uppercase tracking-[0.2em] text-white/35">{copy.format}</dt>
              <dd className="mt-1 font-serif text-base md:text-lg">{copy.text11Private}</dd>
            </div>
            <div>
              <dt className="text-[8px] uppercase tracking-[0.2em] text-white/35">{copy.consultationFee}</dt>
              <dd className="mt-1 font-serif text-base md:text-lg">₹{content.consultationFee}</dd>
            </div>
            <div>
              <dt className="text-[8px] uppercase tracking-[0.2em] text-white/35">{copy.credit}</dt>
              <dd className="mt-1 font-serif text-base md:text-lg">{copy.firstMembership}</dd>
            </div>
            <div>
              <dt className="text-[8px] uppercase tracking-[0.2em] text-white/35">{copy.calendar}</dt>
              <dd className="mt-1 font-serif text-base md:text-lg">{copy.istLive}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section id="consultation-coaches" className="scroll-mt-24">
        <div className="mx-auto max-w-[1440px] px-5 py-10 md:px-8 md:py-14 lg:px-10">
          <div className="mb-7 flex flex-col gap-3 border-b border-white/10 pb-5 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.28em] text-white/40">{copy.meetYourCoaches} </p>
              <h2 className="mt-2 font-serif text-2xl leading-tight md:text-4xl">{copy.pickASpecialist} </h2>
            </div>
            <p className="max-w-xs text-[11px] leading-relaxed text-white/40">{copy.trainingAndNutritionWorkBetter} </p>
          </div>

          <div className="grid gap-5 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:items-start">
            <div className="grid gap-4">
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
            <p className="text-[9px] font-semibold uppercase tracking-[0.3em] text-white/40">
              {content.training.depositTitle}
            </p>
            <h2 className="mt-3 max-w-md font-serif text-3xl leading-tight tracking-tight md:text-4xl">{copy.oneCallAClearStarting} </h2>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/50">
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
                <span className="font-mono text-[9px] tracking-[0.2em] text-white/30">{copy.text0}{index + 1}
                </span>
                <h3 className="mt-5 font-serif text-2xl">{title}</h3>
                <p
                  className={`mt-1 text-[8px] font-semibold uppercase tracking-[0.16em] ${
                    index === 0 ? 'text-white' : 'text-white/45'
                  }`}
                >
                  {status}
                </p>
                <p className="mt-2 text-[10px] leading-relaxed text-white/45">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-6 px-5 py-12 md:flex-row md:items-center md:px-8 md:py-16 lg:px-10">
        <div>
          <p className="flex items-center gap-2 text-[9px] font-semibold uppercase tracking-[0.3em] text-white/40">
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
            className="inline-flex items-center justify-center gap-2 bg-white px-5 py-3.5 text-[9px] font-bold uppercase tracking-[0.16em] text-[#080808] transition-colors hover:bg-[#d4d4d4]"
          >
            <Dumbbell className="h-3.5 w-3.5" /> {copy.bookTraining} </button>
          <button
            type="button"
            onClick={() => {
              setCoach('saketh');
              scrollToId('coach-detail');
            }}
            className="inline-flex items-center justify-center gap-2 border border-white/25 px-5 py-3.5 text-[9px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:border-white hover:bg-white/[0.05]"
          >
            <ChefHat className="h-3.5 w-3.5" /> {copy.exploreNutrition} </button>
        </div>
      </section>

      {booking && (
        <TrainingBookingDialog
          key={`${booking.trainingPackage.id}-${booking.slot?.id ?? 'calendar'}`}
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
