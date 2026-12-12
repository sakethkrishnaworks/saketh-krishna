'use client';

import { useEffect, useState } from 'react';
import { Plus, Minus, Dumbbell, Utensils, Activity } from 'lucide-react';
import { ActiveTab, Cookbook, PurchasableProduct } from '../types';
import { cookbookToProduct } from '../lib/products';
import { useSiteContent } from './SiteContentProvider';
import { COACHING_BENEFITS, COACHING_GOALS } from '../lib/coachingContent';
import CoachesSection from './CoachesSection';
import SmartImage from './SmartImage';
import { LoadingLabel, Skeleton, SkeletonText } from './Skeleton';

interface HomeViewProps {
  onNavigate: (tab: ActiveTab) => void;
  cookbooks: Cookbook[];
  onAddToCart: (product: PurchasableProduct) => void;
  isLoading?: boolean;
}

const ATHLETE_PORTRAIT = '/images/coaching/athlete-portrait.jpg';
const HERO_ROTATION_MS = 6000;

export default function HomeView({ onNavigate, cookbooks, onAddToCart, isLoading }: HomeViewProps) {
  const { content } = useSiteContent();
  const [openFaq, setOpenFaq] = useState<string | null>(null);
  const primaryHero = content.global.heroImage || ATHLETE_PORTRAIT;
  const heroImages = primaryHero === ATHLETE_PORTRAIT ? [primaryHero] : [primaryHero, ATHLETE_PORTRAIT];
  const heroSlideCount = heroImages.length;
  const [activeHero, setActiveHero] = useState(0);

  useEffect(() => {
    setActiveHero(0);
  }, [primaryHero]);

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
          <p className="coaching-eyebrow">{content.home.eyebrow}</p>
          <h1>{content.home.titleLine1}<br /><span>{content.home.titleLine2}</span></h1>
          <p className="coaching-hero-promise">Build a body that performs.</p>
          <p className="coaching-copy">{content.home.intro}</p>
          <div className="coaching-actions">
            <button className="coaching-button" onClick={() => go('training')}>{content.home.primaryCta}</button>
            <button className="coaching-button secondary" onClick={() => document.getElementById('meet-coaches')?.scrollIntoView({ behavior: 'smooth' })}>{content.home.secondaryCta}</button>
          </div>
          <div className="coaching-pillars">
            <span><Dumbbell size={18} /> Purposeful training</span>
            <span><Utensils size={18} /> Practical nutrition</span>
            <span><Activity size={18} /> Consistent support</span>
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
                    alt="Saketh Krishna, founder and nutrition coach"
                    eager
                  />
                </div>
              ))}
            </div>
          </div>
          <div className="coaching-photo-caption"><span>Saketh Krishna · Founder</span><p>Fit Kaizen</p></div>
        </div>
      </section>
      <div className="coaching-banner">YOUR GOALS. YOUR LIFESTYLE. <span>ONE CONNECTED PLAN.</span></div>
      <CoachesSection />
      <section className="coaching-section" id="coaching-goals">
        <div className="coaching-section-heading"><div><p className="coaching-eyebrow">Find your direction</p><h2>Different goals.<br />The same commitment.</h2></div><p>From your first structured routine to your next strength milestone, start with a plan that meets you where you are.</p></div>
        <div className="coaching-card-grid">{COACHING_GOALS.map((goal) => <article key={goal.title} className="coaching-goal-card"><h3>{goal.title}</h3><p>{goal.body}</p><button onClick={() => go('training')}>Discuss your goal</button></article>)}</div>
        <p className="coaching-note">PCOS, thyroid conditions or a previous injury? Share relevant limitations privately during screening. Coaching supports general fitness and nutrition; it does not replace medical care or physiotherapy.</p>
      </section>
      <section className="coaching-benefits">
        <div className="coaching-section">
          <div className="coaching-section-heading"><div><p className="coaching-eyebrow">The coaching experience</p><h2>Your plan. Your coaches.<br /><span>Your progress.</span></h2></div><p>Structure, clarity and accountability, with training and food guidance working towards the same goal.</p></div>
          <div className="coaching-card-grid">{COACHING_BENEFITS.map(([title, body]) => <article key={title}><span className="coaching-check">✓</span><h3>{title}</h3><p>{body}</p></article>)}</div>
          <button className="coaching-button mt-8" onClick={() => go('training')}>Explore coaching</button>
        </div>
      </section>
      <section className="coaching-section">
        <div className="coaching-section-heading"><div><p className="coaching-eyebrow">Make the first move</p><h2>A clear path forward.</h2></div><p>No one-size-fits-all start. A conversation helps your coaches understand the right level of support.</p></div>
        <div className="coaching-card-grid">{[
          ['Book a discovery call', 'Choose a published consultation slot and share what you want to work towards.'],
          ['Build the right plan', 'Discuss your training history, food preferences, equipment and weekly routine.'],
          ['Put consistency to work', 'Agree on your coaching package and begin with clear goals and regular reviews.'],
        ].map(([title, body]) => <article key={title} className="coaching-goal-card"><h3>{title}</h3><p>{body}</p></article>)}</div>
      </section>
      <section className="coaching-library">
        <div className="coaching-section">
          <div className="coaching-section-heading"><div><p className="coaching-eyebrow">Eat smart, every day</p><h2>Good food is part of the plan.</h2></div><button className="coaching-text-button" onClick={() => go('cookbooks')}>Explore the cookbook library</button></div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy={isLoading}>
            {isLoading ? (
              <>
                <LoadingLabel label="Loading the cookbook library" />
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
              cookbooks.slice(0, 3).map((book) => (
                <article className="coaching-book" key={book.id}>
                  <button onClick={() => go('cookbooks')} aria-label={`View ${book.title}`}>
                    <SmartImage src={book.image} alt={book.title} />
                  </button>
                  <h3>{book.title}</h3>
                  <p>{book.description}</p>
                  <div>
                    <span>₹{book.price.toLocaleString('en-IN')}</span>
                    <button onClick={() => onAddToCart(cookbookToProduct(book))}>Add to cart</button>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      </section>
      <section className="coaching-section coaching-faq">
        <div><p className="coaching-eyebrow">Before you start</p><h2>Your questions, answered.</h2></div>
        <div>{content.faqs.map((faq) => <article key={faq.id}><h3><button aria-expanded={openFaq === faq.id} aria-controls={`answer-${faq.id}`} onClick={() => setOpenFaq(openFaq === faq.id ? null : faq.id)}>{faq.question}{openFaq === faq.id ? <Minus size={20} /> : <Plus size={20} />}</button></h3><p id={`answer-${faq.id}`} hidden={openFaq !== faq.id}>{faq.answer}</p></article>)}</div>
      </section>
      <section className="coaching-final"><p className="coaching-eyebrow">Fit Kaizen</p><h2>Show up for the<br /><span>stronger you.</span></h2><p>Unlock your potential. Start with a conversation.</p><button className="coaching-button" onClick={() => go('training')}>Book a consultation</button></section>
    </div>
  );
}
