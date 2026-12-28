'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  Clock3,
  ShoppingBag,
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
  TrainingBooking,
} from '../types';
import {
  SAKETH_CONSULTATION_PACKAGE,
  TRAINING_PACKAGES,
  normalizeCoachId,
  normalizeTrainingPackage,
} from '../lib/training';
import ConsultationSteps from './ConsultationSteps';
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
  onConfirmed: (booking: TrainingBooking) => void;
  onAddToCart: (product: PurchasableProduct) => void;
  userName?: string;
  userEmail?: string;
  isDemo: boolean;
  isCatalogLoading?: boolean;
  onPreviewBooking?: () => void;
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

function CoachCard({id,onSelect,image,eyebrow,name,focus}:{
  id: CoachId;
  onSelect: (id: CoachId) => void;
  image: string;
  eyebrow: string;
  name: string;
  focus: string;
}) {
  return <button type="button" className="consult-coach" onClick={()=>onSelect(id)}>
    <SmartImage src={image} alt=""/>
    <span className="consult-coach-copy">
      <span className="consult-specialty">{eyebrow}</span>
      <strong>{name}</strong>
      <span>{focus}</span>
      <span className="consult-choice">Choose {id==='saketh'?'Saketh':'Akash'} <ArrowRight size={19}/></span>
    </span>
  </button>;
}

function AkashPanel({
  packages,
  packagesLoading,
  onBook,
  contentNote,
}: {
  packages: TrainingPackage[];
  packagesLoading: boolean;
  onBook: (pkg: TrainingPackage) => void;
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
                      aria-label={`Check availability for ${pkg.title}`} onClick={() => onBook(pkg)}
                      className="inline-flex items-center gap-1.5 border border-white/25 px-4 py-2.5 text-[13px] font-bold uppercase tracking-[0.06em] text-white transition-colors hover:border-white hover:bg-white hover:text-[#080808]"
                    >Check availability <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

      </div>
    </div>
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
  onAdd: (product: PurchasableProduct) => void;
  onBook: (trainingPackage: TrainingPackage) => void;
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
          Check availability<ArrowUpRight size={17} />
        </button>
      </section>
    </div>
  );
}

export default function ConsultationView({
  onNavigate,
  dietPlans,
  coachingPlans,
  consultations,
  courses,
  onConfirmed,
  onAddToCart,
  userName,
  userEmail,
  isDemo,
  isCatalogLoading,
  onPreviewBooking,
}: ConsultationViewProps) {
  const { content } = useSiteContent();
  const copy = content.pages.Consultation;
  const [coach, setCoach] = useState<CoachId | null>(null);
  const [packages, setPackages] = useState<TrainingPackage[]>(TRAINING_PACKAGES);
  const [packagesLoading, setPackagesLoading] = useState(!isDemo);
  const [interests, setInterests] = useState<ServiceId[]>([]);
  const [booking, setBooking] = useState<TrainingPackage | null>(null);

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
    if (coach === 'akash') void loadPackages();
  }, [coach, loadPackages]);


  const selectCoach = (next: CoachId | null) => {
    setCoach(next);
    requestAnimationFrame(() => {
      window.scrollTo(0,0);
      document.getElementById('consultation-heading')?.focus({preventScroll:true});
    });
  };
  const openBooking = (pkg: TrainingPackage) => {
    if (onPreviewBooking) return onPreviewBooking();
    setBooking(pkg);
  };

  return <div className="consultation-page consult-flow">
    <div className="consult-frame">
      <ConsultationSteps current={coach ? 2 : 1}/>
      {coach && <button className="consult-back" onClick={()=>selectCoach(null)}>← Change coach</button>}
      <header className="consult-intro">
        <p>{copy.consultation} · 1:1 video call</p>
        <h1 id="consultation-heading" tabIndex={-1}>{coach ? (coach==='saketh' ? 'Nutrition with Saketh' : 'Training with Akash') : 'Choose your coach'}</h1>
        <div>{coach ? (coach==='saketh' ? 'Select the topics you want to discuss, then choose a time.' : 'Choose a programme to discuss during your call.') : content.training.intro}</div>
        {coach && <div className="consult-fee"><strong>₹{content.consultationFee} consultation</strong><span>Credited towards your first coaching membership</span></div>}
      </header>
      {!coach ? (
            <div className="grid min-w-0 gap-5 sm:grid-cols-2">
              <CoachCard
                id="saketh"
                onSelect={selectCoach}
                image={content.global.sakethImage || content.global.storyImage}
                eyebrow={copy.founderNutritionFood}
                name={copy.sakethKrishna}
                focus={copy.cookbooksRecipesDietPlansAnd}
              />
              <CoachCard
                id="akash"
                onSelect={selectCoach}
                image={content.global.akashImage}
                eyebrow={copy.trainingPerformance}
                name={copy.akash}
                focus={copy.text11TrainingAndTraining}
              />
            </div>
      ) : (
            <div
              id="coach-detail"
              className="scroll-mt-24 border border-white/15 bg-[#0b0b0b]"
            >
              {coach === 'akash' ? (
                <AkashPanel
                  packages={packages}
                  packagesLoading={packagesLoading}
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
                  onAdd={onAddToCart}
                  onBook={openBooking}
                  onNavigate={onNavigate}
                />
              )}
            </div>
      )}
      <p className="consult-policy">All times are in IST. Cancellations and missed calls are non-refundable.</p>
    </div>
    {booking && <TrainingBookingDialog
      serviceInterests={booking.coachId === 'saketh' ? serviceIds.filter(id => interests.includes(id)) : undefined}
      trainingPackage={booking}
      userName={userName}
      userEmail={userEmail}
      isDemo={isDemo}
      onClose={()=>setBooking(null)}
      onChangePackage={()=>setBooking(null)}
      onConfirmed={onConfirmed}
    />}
  </div>;
}
