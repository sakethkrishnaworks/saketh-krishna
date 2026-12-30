'use client';

import { useState } from 'react';
import { Plus, Minus, ArrowRight } from 'lucide-react';
import { ActiveTab, Cookbook, PurchasableProduct } from '../types';
import { bestOffer } from '../lib/promo';
import { cookbookToProduct } from '../lib/products';
import { useSiteContent } from './SiteContentProvider';
import CookbookCard, { cookbookRow } from './CookbookCard';
import { HomeTestimonials, TestimonialLink } from './HomeTestimonials';
import CoachesSection from './CoachesSection';
import SK from '../../assets/sk.jpg';
import guide from './HomeGuide.module.css';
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


const artworkSizes = [[],[200,272],[191,272],[184,272],[190,272],[191,272],
  [252,295],[239,295],[238,295],[240,295],[318,321],[328,321],[330,321]];

const goalPhotos = [
  ['15-0','15-1'], ['lean-muscle'], ['fat-before','fat-after'], ['strength'],
];

function GoalPhotos({index,title}:{index:number;title:string}) {
  const photos = goalPhotos[index];
  return <div className={guide.goalPhotos}>
    {photos.map((file,i) => {
      const label = i === 0 ? 'Before' : 'After';
      return <div key={file}>
        <SmartImage src={'/testimonials/'+file+'.webp'} alt={photos.length===1 ? title : title+' · '+label}/>
        {photos.length===2 && <span>{label}</span>}
      </div>;
    })}
  </div>;
}

export default function HomeView({ onNavigate, cookbooks, owned, onLibrary, onAddToCart, isLoading }: HomeViewProps) {
  const { content, day } = useSiteContent();
  const offer = bestOffer(content.festivals, undefined, day);
  const copy = content.pages.Home;
  const [openFaq, setOpenFaq] = useState<string | null>(null);
  const coaches = [
    {profile:content.pages.Coaches.sakethProfile,src:content.global.sakethImage || content.global.storyImage || SK.src},
    {profile:content.pages.Coaches.akashProfile,src:content.global.akashImage || '/images/coaching/athlete-portrait.jpg'},
  ];

  const go = onNavigate;
  return (
    <div className="coaching-public">
      <div className={guide.guide}>
        <div className={guide.wrap}>
          <div className={guide.masthead}>
            <strong>{copy.fitKaizen.split(' ')[0]} <span>{copy.fitKaizen.split(' ').slice(1).join(' ')}</span></strong>
            <p>{content.home.eyebrow}</p>
          </div>
          {offer.festival && <button className="festival-ribbon" onClick={()=>go('cookbooks')}>
            <span>{offer.label}</span><span>Shop cookbooks →</span>
          </button>}
          <section className={guide.cover}>
            <div>
              <h1>{content.home.titleLine1} {content.home.titleLine2}</h1>
              <p>{content.home.intro}</p>
            </div>
            <div className={guide.portrait}>
              {coaches.map(({profile,src},index)=>{
                const [name,role]=profile.split('\n');
                return <figure key={index}>
                  <SmartImage src={src} alt={name} eager/>
                  <figcaption><strong>{name}</strong><span>{role}</span></figcaption>
                </figure>;
              })}
            </div>
            <div className={guide.actions}>
              <button className={guide.primary} onClick={()=>go('training')}>{content.pages.Header.startCoaching}<ArrowRight size={18}/></button>
              <button onClick={()=>document.getElementById('meet-coaches')?.scrollIntoView({behavior:'smooth'})}>{content.home.secondaryCta}</button>
            </div>
          </section>
          <section className={guide.why}>
            <div><h2>{copy.whyHeading}</h2><p>{copy.whyIntro}</p></div>
            <div><p>{copy.whyBody}</p><strong>{copy.whySignature}</strong></div>
          </section>
          <TestimonialLink open={()=>go('testimonials')}/>
          {[
            {heading:copy.progressHeading,intro:copy.progressIntro,items:rows(copy.progressSteps),offset:1},
            {heading:copy.programmesHeading,intro:copy.programmesIntro,items:rows(copy.programmeList).slice(0,4),offset:6},
            {heading:copy.supportHeading,intro:copy.supportIntro,items:rows(copy.programmeList).slice(4),offset:10},
          ].map(({heading,intro,items,offset})=>items.length>0 && <section key={offset}
            id={offset===6?'coaching-goals':undefined} className={guide.group}>
            <h2>{heading}</h2><p>{intro}</p>
            <div className={offset===6 ? guide.goals : guide.grid}>
              {items.map(([title,body],i)=><article key={i}>
                {offset===6 ? <GoalPhotos index={i} title={title}/> : offset+i<=(offset===1?5:12) && <SmartImage src={'/coaching-guide/'+(offset+i)+'.webp'}
                  width={artworkSizes[offset+i][0]} height={artworkSizes[offset+i][1]} alt=""/>}
                <div><h3>{offset!==1 && (offset+i-5)+'. '}{title}</h3><p>{body}</p></div>
              </article>)}
            </div>
          </section>)}
          <div className={guide.end}>
            <strong>{copy.programmeClosing}</strong>
            <button className={guide.primary} onClick={()=>go('training')}>{content.pages.Header.startCoaching}<ArrowRight size={18}/></button>
          </div>
        </div>
      </div>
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
      <CoachesSection />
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
      <section className="coaching-final"><p className="coaching-eyebrow">{copy.fitKaizen}</p><h2>{copy.showUpForThe}<br /><span>{copy.strongerYou}</span></h2><p>{copy.unlockYourPotentialStartWith}</p><button className="coaching-button" onClick={() => go('training')}>{content.pages.Header.startCoaching}</button></section>
    </div>
  );
}
