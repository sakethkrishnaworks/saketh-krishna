import {PlanOffer,PriceTag} from './PlanOffer';
import {planOffer,seasonalPrice} from '../lib/promo';
import {useState} from 'react';
import {ArrowRight} from 'lucide-react';
import type {TrainingPackage} from '../types';
import {fields, plans, prices, questions, strengthListPrice} from '../lib/akApplication';
import {useSiteContent} from './SiteContentProvider';

export function AkashPlans({onBook}:{onBook:(pkg:TrainingPackage)=>void}) {
  const {content,day}=useSiteContent();
  const campaign=planOffer(content.festivals,day);
  const rates=prices(content.pages.Application);
  return <section className="p-5 md:p-7">
    <h2 className="font-serif text-3xl">Choose your plan</h2>
    <p className="mt-2 mb-5 text-white/85">Only the ₹{rates.registration} registration fee is due today. Your preferred training schedule is separate from the introductory call. {campaign.valid && 'Seasonal prices apply to plans recommended during the offer.'}</p>
    <p className="mb-4 text-sm font-medium text-orange-200">Choose a free cookbook with every training plan.</p>
    <div className="grid gap-4 sm:grid-cols-2">
      {(Object.keys(plans) as (keyof typeof plans)[]).map(key=>{
        const [name,description]=plans[key];
        const quote=seasonalPrice(Number(rates[key]),campaign);
        const price='₹'+quote.price.toLocaleString('en-IN');
        return <button key={key} type="button" className="group flex flex-col items-start gap-3 rounded-xl border border-white/20 bg-[#151515] p-5 text-left hover:border-orange-400 focus-visible:outline-orange-300"
          onClick={()=>onBook({id:'ak-'+key,coachId:'akash',title:name+' · '+price,description,
            duration:'Introductory call',sessions:'1:1',format:'Video call',features:[],tagline:description})}>
          <PlanOffer season={quote.season}/>
          {!quote.season && <PriceTag label={key==='strength1' && quote.price<strengthListPrice
            ? 'Offer · Save ₹'+(strengthListPrice-quote.price).toLocaleString('en-IN') : 'Free cookbook'}/>}
          <span className="text-xl font-semibold">{name}</span>
          <span className="flex flex-wrap items-baseline gap-2">
            <strong className="text-3xl text-orange-300">{price}</strong>
            {key==='strength1'&&Number(rates[key])<strengthListPrice&&<s className="text-white/75">₹10,000</s>}
          </span>
          <span className="mb-3 text-white/85">{description}</span>
          <span className="mt-auto flex items-center gap-2 font-semibold text-orange-300">Apply for {name} <ArrowRight size={18}/></span>
        </button>;
      })}
    </div>
  </section>;
}

export function AkashQuestions({answers}:{answers:Record<string,string>}) {
  const [challenges,setChallenges]=useState(()=>answers.challenge?.split(' · ')||[]);
  const control='mt-2 block w-full rounded-lg border border-white/25 bg-black p-3 text-base text-white focus:border-orange-400';
  return <div className="mt-5 grid gap-5 sm:grid-cols-3">
    {Object.entries(fields).slice(3).map(([key,label])=>{
      const numeric=key!=='location';
      return <label className={numeric?'min-w-0':'sm:col-span-3'} key={key}>{label}
        <input required name={key} defaultValue={answers[key]} className={control} maxLength={150}
          type={numeric?'number':'text'} min={numeric?1:undefined} max={numeric?key==='age'?120:999:undefined} step={numeric&&key!=='age'?0.01:undefined}/>
      </label>;
    })}
    {Object.entries(questions).map(([key,[label,...options]])=>key==='challenge'?
      <fieldset key={key} className="min-w-0 sm:col-span-3">
        <legend className="font-semibold">Your biggest challenges</legend>
        <p className="my-2 text-sm text-orange-200" aria-live="polite">Select 1 to 3 · {challenges.length} selected</p>
        <input type="hidden" name="challenge" value={challenges.join(' · ')}/>
        {options.map(option=>{
          const checked=challenges.includes(option);
          return <label key={option} className="mb-2 flex cursor-pointer items-center gap-3 rounded-lg border border-white/20 p-3 has-checked:border-orange-400 has-checked:bg-orange-400/10 has-disabled:opacity-60">
            <input className="size-5 shrink-0 accent-orange-500" type="checkbox" checked={checked}
              disabled={!checked&&challenges.length>=3}
              onChange={()=>setChallenges(checked?challenges.filter(item=>item!==option):[...challenges,option])}/>
            {option}
          </label>;
        })}
      </fieldset>:<label key={key} className="min-w-0 sm:col-span-3">
      {key==='time'?'Preferred training time · Mon–Sat (IST)':label}
      <select className={control} name={key} required defaultValue={answers[key]||''}>
        <option disabled value="">Select an option</option>
        {options.map(option=><option key={option}>{option}</option>)}
      </select>
    </label>)}
    <label className="flex gap-3 sm:col-span-3"><input required className="mt-1 size-5 shrink-0 accent-orange-500" type="checkbox" defaultChecked={answers.consent==='yes'} name="consent" value="yes"/>I agree to Fit Kaizen storing my details and measurements for coaching review and contacting me about this application.</label>
  </div>;
}
