'use client';

import { useEffect, useState } from 'react';
import { Plus, Minus, Dumbbell, Utensils, Activity } from 'lucide-react';
import { ActiveTab, Cookbook, PurchasableProduct } from '../types';
import { bestOffer } from '../lib/promo';
import { cookbookToProduct } from '../lib/products';
import { useSiteContent } from './SiteContentProvider';
import CookbookCard, { cookbookRow } from './CookbookCard';
import { HomeTestimonials, TestimonialLink } from './HomeTestimonials';
import CoachesSection from './CoachesSection';
import SmartImage from './SmartImage';
import { LoadingLabel, Skeleton, SkeletonText } from './Skeleton';

function rows(text: string) {
  return text.split('\n').filter(Boolean).map(line => line.split(/\s*\|\s*/));
}

interface HomeViewProps {
  onNavigate: (tab: ActiveTab) => void;
  cookbooks: Cookbook[];
  owned?: Set<string>;
  onLibrary?: () => void;
  onAddToCart: (product: PurchasableProduct) => void;
  isLoading?: boolean;
}


const HERO_ROTATION_MS = 6000;

export default function HomeView({ onNavigate, cookbooks, owned, onLibrary, onAddToCart, isLoading }: HomeViewProps) {
  const { content, day } = useSiteContent();
  const offer = bestOffer(content.festivals, undefined, day);
  const copy = content.pages.Home;
  const [openFaq, setOpenFaq] = useState<string | null>(null);
  const secondaryHero = content.global.secondaryHeroImage;
  const primaryHero = content.global.heroImage || secondaryHero;
  const heroImages = !secondaryHero || primaryHero === secondaryHero ? [primaryHero] : [primaryHero, secondaryHero];
  const heroSlideCount = heroImages.length;
  const [activeHero, setActiveHero] = useState(0);

  useEffect(() => {
    setActiveHero(0);
  }, [primaryHero, secondaryHero]);

  useEffect(() => {
    if (heroSlideCount < 2) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      setActiveHero((index) => (index + 1) % heroSlideCount);
    }, HERO_ROTATION_MS);
    return () => window.clearInterval(timer);
  }, [heroSlideCount]);

  const go = (tab: ActiveTab) => { onNavigate(tab); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  return (
    <div className="coaching-public">
      <section className="coaching-hero">
        <div className="coaching-hero-copy">
          <TestimonialLink open={() => go('testimonials')} />
          {offer.festival && (
            <button className="festival-ribbon" onClick={() => go('cookbooks')}>
              <span>{offer.label}</span><span>Shop cookbooks →</span>
            </button>
          )}
          <p className="coaching-eyebrow">{content.home.eyebrow}</p>
          <h1>{content.home.titleLine1}<br /><span>{content.home.titleLine2}</span></h1>
          <p className="coaching-hero-promise">{copy.buildABodyThatPerforms}</p>
          <p className="coaching-copy">{content.home.intro}</p>
          <div className="coaching-actions">
            <button className="coaching-button" onClick={() => go('training')}>{content.home.primaryCta}</button>
            <button className="coaching-button secondary" onClick={() => document.getElementById('meet-coaches')?.scrollIntoView({ behavior: 'smooth' })}>{content.home.secondaryCta}</button>
          </div>
          <div className="coaching-pillars">
            <span><Dumbbell size={18} /> {copy.purposefulTraining}</span>
            <span><Utensils size={18} /> {copy.practicalNutrition}</span>
            <span><Activity size={18} /> {copy.consistentSupport}</span>
          </div>
        </div>
        <div className="coaching-hero-image">
          <div className="coaching-hero-media">
            <div
              className="coaching-hero-track"
              style={{ transform: `translateX(-${activeHero * 100}%)` }}
            >
              {heroImages.map((src, index) => (
                <div
                  key={src}
                  className="coaching-hero-slide"
                  aria-hidden={index !== activeHero}
                >
                  <SmartImage
                    src={src}
                    alt={index === 0 ? copy.sakethKrishnaFounder : copy.secondaryCaption}
                    eager
                  />
                </div>
              ))}
            </div>
          </div>
          <div className="coaching-photo-caption"><span>{activeHero === 0 ? copy.sakethKrishnaFounder : copy.secondaryCaption}</span><p>{copy.fitKaizen}</p></div>
        </div>
      </section>
      <HomeTestimonials open={() => go('testimonials')} />
      {content.home.showStats && (
        <dl className="mx-auto flex max-w-6xl flex-wrap justify-evenly gap-6 px-6 py-8 text-center">
          {content.home.stats.map(stat => (
            <div key={stat.label}>
              <dt className="text-sm text-white/70">{stat.label}</dt>
              <dd className="mt-1 font-serif text-3xl">{stat.value}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="coaching-banner">{copy.yourGOALSYOURLIFESTYLE} <span>{copy.oneCONNECTEDPLAN}</span></div>
      <CoachesSection />
      <section className="coaching-section" id="coaching-goals">
        <div className="coaching-section-heading"><div><p className="coaching-eyebrow">{copy.findYourDirection}</p><h2>{copy.differentGoals}<br />{copy.theSameCommitment}</h2></div><p>{copy.fromYourFirstStructuredRoutine}</p></div>
        <div className="coaching-card-grid">{rows(copy.goals).map(([title, body]) => <article key={title} className="coaching-goal-card"><h3>{title}</h3><p>{body}</p><button onClick={() => go('training')}>{copy.discussYourGoal}</button></article>)}</div>
        <p className="coaching-note">{copy.pcosThyroidConditionsOrA}</p>
      </section>
      <section className="coaching-benefits">
        <div className="coaching-section">
          <div className="coaching-section-heading"><div><p className="coaching-eyebrow">{copy.theCoachingExperience}</p><h2>{copy.yourPlanYourCoaches}<br /><span>{copy.yourProgress}</span></h2></div><p>{copy.structureClarityAndAccountabilityWith}</p></div>
          <div className="coaching-card-grid">{rows(copy.benefits).map(([title, body]) => <article key={title}><span className="coaching-check">✓</span><h3>{title}</h3><p>{body}</p></article>)}</div>
          <button className="coaching-button mt-8" onClick={() => go('training')}>{copy.exploreCoaching}</button>
        </div>
      </section>
      <section className="coaching-section">
        <div className="coaching-section-heading"><div><p className="coaching-eyebrow">{copy.makeTheFirstMove}</p><h2>{copy.aClearPathForward}</h2></div><p>{copy.noOneSizeFitsAll}</p></div>
        <div className="coaching-card-grid">{[
          [copy.bookADiscoveryCall, copy.chooseAPublishedConsultationSlot],
          [copy.buildTheRightPlan, copy.discussYourTrainingHistoryFood],
          [copy.putConsistencyToWork, copy.agreeOnYourCoachingPackage],
        ].map(([title, body]) => <article key={title} className="coaching-goal-card"><h3>{title}</h3><p>{body}</p></article>)}</div>
      </section>
      <section className="coaching-library">
        <div className="coaching-section">
          <div className="coaching-section-heading"><div><p className="coaching-eyebrow">{copy.eatSmartEveryDay}</p><h2>{copy.goodFoodIsPartOf}</h2></div><button className="coaching-text-button" onClick={() => go('cookbooks')}>{copy.exploreTheCookbookLibrary}</button></div>
          <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-3" aria-busy={isLoading}>
            {isLoading ? (
              <>
                <LoadingLabel label={copy.loadingTheCookbookLibrary} />
                {Array.from({ length: 3 }).map((_, index) => (
                  <div className="coaching-book" key={`library-skeleton-${index}`} aria-hidden="true">
                    <Skeleton className="h-[310px] w-full" />
                    <Skeleton className="mt-6 h-6 w-3/4" />
                    <SkeletonText lines={2} className="mt-3" />
                    <div>
                      <Skeleton className="h-5 w-16" />
                      <Skeleton className="h-9 w-24" />
                    </div>
                  </div>
                ))}
              </>
            ) : (
              cookbookRow(cookbooks).slice(0, 3).map(({ book, preview }) => (
                <CookbookCard onLibrary={owned?.has(book.id) ? onLibrary : undefined} key={book.id} book={book} onAdd={preview ? undefined : () => onAddToCart(cookbookToProduct(book))} />
              ))
            )}
          </div>
        </div>
      </section>
      <section className="coaching-section coaching-faq">
        <div><p className="coaching-eyebrow">{copy.beforeYouStart}</p><h2>{copy.yourQuestionsAnswered}</h2></div>
        <div>{content.faqs.map((faq) => <article key={faq.id}><h3><button aria-expanded={openFaq === faq.id} aria-controls={`answer-${faq.id}`} onClick={() => setOpenFaq(openFaq === faq.id ? null : faq.id)}>{faq.question}{openFaq === faq.id ? <Minus size={20} /> : <Plus size={20} />}</button></h3><p id={`answer-${faq.id}`} hidden={openFaq !== faq.id}>{faq.answer}</p></article>)}</div>
      </section>
      <section className="coaching-final"><p className="coaching-eyebrow">{copy.fitKaizen}</p><h2>{copy.showUpForThe}<br /><span>{copy.strongerYou}</span></h2><p>{copy.unlockYourPotentialStartWith}</p><button className="coaching-button" onClick={() => go('training')}>{copy.bookAConsultation}</button></section>
    </div>
  );
}
