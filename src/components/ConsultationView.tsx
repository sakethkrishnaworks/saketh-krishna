'use client';

import {planOffer,seasonalPrice} from '../lib/promo';
import {foodServices} from '../lib/defaultDietPlans';
import {money} from '../lib/coachingJourney';
import {PlanOffer,PriceTag} from './PlanOffer';
import { useEffect, useState } from 'react';
import { ArrowRight, BookOpen } from 'lucide-react';
import {DIET_PLANS} from '../data';
import {
  CoachId,
  DietPlan,
  TrainingPackage,
  TrainingBooking,
} from '../types';
import {
  SAKETH_CONSULTATION_PACKAGE,
} from '../lib/training';
import ConsultationSteps from './ConsultationSteps';
import { dietInterest, serviceIds, type ServiceId } from '../lib/sakethServices';
import {AkashPlans} from './Application';
import {prices} from '../lib/akApplication';
import { useSiteContent } from './SiteContentProvider';
import SmartImage from './SmartImage';
import TrainingBookingDialog from './TrainingBookingDialog';
import { Skeleton } from './Skeleton';

interface ConsultationViewProps {
  dietPlans: DietPlan[];
  onConfirmed: (booking: TrainingBooking) => void;
  userName?: string;
  userEmail?: string;
  isDemo: boolean;
  isCatalogLoading?: boolean;
  onPreviewBooking?: () => void;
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

function SakethPanel({selected,onSelect,dietPlans,onBook,isCatalogLoading}:{
  selected:ServiceId[];onSelect:(ids:ServiceId[])=>void;dietPlans:DietPlan[];
  onBook:(pkg:TrainingPackage)=>void;isCatalogLoading?:boolean;
}){
  const {content,day}=useSiteContent();
  const campaign=planOffer(content.festivals,day);
  const cards=[
    ...dietPlans.map(plan=>({...plan,interest:dietInterest(plan),diet:true})),
    ...foodServices.map(item=>({...item,interest:item.id,diet:false}))
  ];
  const ids=Array.from(new Set(cards.map(c=>c.interest)));
  const active=selected.filter(id=>ids.includes(id));
  const all=ids.every(id=>active.includes(id));
  if(isCatalogLoading)return <Skeleton className="h-80 w-full"/>;
  return <section className="p-5 md:p-7">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-serif text-3xl">Choose your interests</h2>
      <button type="button" className="min-h-11 text-sm font-semibold text-orange-200 underline underline-offset-4" onClick={()=>onSelect(all?[]:ids)}>{all?'Clear all':'Select all'}</button>
    </div>
    <p className="my-3 flex items-center gap-2 text-sm text-orange-200"><BookOpen size={17} className="shrink-0"/>Choose a free cookbook with every diet plan.</p>
    <div className="grid gap-3 sm:grid-cols-6">
      {cards.map(({id,title,description,price,diet,interest})=>{
        const checked=active.includes(interest);
        const quote=diet?seasonalPrice(price,campaign):{price,season:undefined};
        return <label key={id} className={'flex cursor-pointer flex-col gap-2 rounded-xl border p-4 transition-colors focus-within:ring-2 focus-within:ring-orange-300 '+(diet?'sm:col-span-3 ':'sm:col-span-2 ')+(checked?'border-orange-400 bg-orange-400/10':'border-white/20 bg-[#151515] hover:border-orange-300')}>
          <span className="flex items-start justify-between gap-3 text-lg font-semibold">{title}
            <input type="checkbox" aria-label={title} className="mt-1 size-5 shrink-0 accent-orange-400" checked={checked}
              onChange={()=>onSelect(checked?active.filter(i=>i!==interest):[...active,interest])}/>
          </span>
          <PlanOffer season={quote.season}/>
          {!quote.season && diet && <PriceTag label="Free cookbook"/>}
          <strong className="text-2xl text-orange-300">{id==='restaurant'?'From ':''}{money(quote.price)}{id==='recipes'&&<span className="text-sm font-normal"> / diet plan</span>}</strong>
          <span className="text-sm leading-5 text-white/85">{description}</span>
        </label>;
      })}
    </div>
    {campaign.valid&&<p className="mt-3 text-sm text-white/80">Seasonal prices apply to diet plans recommended during the offer.</p>}
    <button type="button" disabled={!active.length} onClick={()=>onBook(SAKETH_CONSULTATION_PACKAGE)}
      className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-orange-400 px-4 font-bold text-black disabled:opacity-50">
      Book consultation · {money(content.consultationFee)} <ArrowRight size={17}/>
    </button>
  </section>;
}

export default function ConsultationView({
  dietPlans,
  onConfirmed,
  userName,
  userEmail,
  isDemo,
  isCatalogLoading,
  onPreviewBooking,
}: ConsultationViewProps) {
  const { content } = useSiteContent();
  const copy = content.pages.Consultation;
  const [coach, setCoach] = useState<CoachId | null>(()=>{
    const id=typeof window==='undefined'?null:new URLSearchParams(location.search).get('coach');
    return id==='akash'||id==='saketh'?id:null;
  });
  const [interests, setInterests] = useState<ServiceId[]>([]);
  const [booking, setBooking] = useState<TrainingPackage | null>(null);

  useEffect(()=>{
    const syncCoach=()=>{
      const id=new URLSearchParams(location.search).get('coach');
      const service=new URLSearchParams(location.search).get('service');
      if(id==='saketh' && serviceIds.includes(service as ServiceId)){
        const aliases:Partial<Record<ServiceId,ServiceId>>={diet:'custom-diet-plan',coaching:'custom-diet-plan',sessions:'meal-prep',learn:'meal-prep',business:'restaurant'};
        setInterests([aliases[service as ServiceId]??service as ServiceId]);
      }
      setCoach(id==='akash'||id==='saketh'?id:null);
      setBooking(null);
    };
    syncCoach();
    window.addEventListener('popstate',syncCoach);
    return ()=>window.removeEventListener('popstate',syncCoach);
  },[]);

  const selectCoach = (next: CoachId | null) => {
    if(location.pathname==='/coaching'){
      const url=new URL(location.href);
      if(next) url.searchParams.set('coach',next);
      else url.searchParams.delete('coach');
      url.searchParams.delete('service');
      history.pushState(null,'',url);
    }
    setCoach(next);
    requestAnimationFrame(() => {
      window.scrollTo({top:0,behavior:'instant'});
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
      {!userEmail && !onPreviewBooking && <p className="my-4 rounded-xl border border-orange-300/25 bg-orange-300/5 px-4 py-3 text-sm leading-relaxed text-orange-100">
        <strong>Book as a guest.</strong> No sign-in required. We’ll send your consultation confirmation to your email.
      </p>}
      {coach && <button className="consult-back" onClick={()=>selectCoach(null)}>← Change coach</button>}
      <header className="consult-intro">
        <p>Coaching · 1:1 video call</p>
        <h1 id="consultation-heading" tabIndex={-1}>{coach ? (coach==='saketh' ? 'Nutrition with Saketh' : 'Training with Akash') : 'Choose your coach'}</h1>
        <div>{coach ? (coach==='saketh' ? 'Select one or more options. Pay for your plan after the call.' : 'Choose a plan, complete your application and book your introductory call.') : "Explore services and pricing, then book a call with your coach."}</div>
        {coach && <div className="consult-fee"><strong>₹{coach==='akash'?prices(content.pages.Application).registration:content.consultationFee} registration</strong><span>Credited towards your first coaching membership</span></div>}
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
                eyebrow={content.pages.Coaches.akashProfile.split('\n')[1]}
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
                <AkashPlans onBook={openBooking}/>
              ) : (
                <SakethPanel
                  selected={interests}
                  onSelect={setInterests}
                  dietPlans={dietPlans.length ? dietPlans : DIET_PLANS}
                  isCatalogLoading={isCatalogLoading}
                  onBook={openBooking}
                />
              )}
            </div>
      )}
      <p className="consult-policy">All times are in IST. Cancellations and missed calls are non-refundable.</p>
    </div>
    {booking && <TrainingBookingDialog
      serviceInterests={booking.coachId === 'saketh' ? interests : undefined}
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
