import {ArrowRight} from 'lucide-react';
import type {TrainingPackage} from '../types';
import {fields, plans, prices, questions} from '../lib/akApplication';
import {useSiteContent} from './SiteContentProvider';

export function AkashPlans({onBook}:{onBook:(pkg:TrainingPackage)=>void}) {
  const {content}=useSiteContent();
  const rates=prices(content.pages.Application);
  return <section className="p-5 md:p-7">
    <h2 className="font-serif text-3xl">Choose your plan</h2>
    <p className="mt-2 mb-5 text-white/85">Only the ₹{rates.registration} registration fee is due today. Your preferred training schedule is separate from the introductory call.</p>
    <div className="grid gap-4 sm:grid-cols-2">
      {(Object.keys(plans) as (keyof typeof plans)[]).map(key=>{
        const [name,description]=plans[key];
        const price='₹'+Number(rates[key]).toLocaleString('en-IN');
        return <button key={key} type="button" className="group flex flex-col items-start gap-3 rounded-xl border border-white/20 bg-[#151515] p-5 text-left hover:border-orange-400 focus-visible:outline-orange-300"
          onClick={()=>onBook({id:'ak-'+key,coachId:'akash',title:name+' · '+price,description,
            duration:'Introductory call',sessions:'1:1',format:'Video call',features:[],tagline:description})}>
          <span className="text-xl font-semibold">{name}</span>
          <strong className="text-3xl text-orange-300">{price}</strong>
          <span className="mb-3 text-white/85">{description}</span>
          <span className="mt-auto flex items-center gap-2 font-semibold text-orange-300">Apply for {name} <ArrowRight size={18}/></span>
        </button>;
      })}
    </div>
  </section>;
}

export function AkashQuestions({answers}:{answers:Record<string,string>}) {
  const control='mt-2 block w-full rounded-lg border border-white/25 bg-black p-3 text-base text-white focus:border-orange-400';
  return <div className="mt-5 grid gap-5 sm:grid-cols-3">
    {Object.entries(fields).slice(3).map(([key,label])=>{
      const numeric=key!=='location';
      return <label className={numeric?'min-w-0':'sm:col-span-3'} key={key}>{label}
        <input required name={key} defaultValue={answers[key]} className={control} maxLength={150}
          type={numeric?'number':'text'} min={numeric?1:undefined} max={numeric?key==='age'?120:999:undefined} step={numeric&&key!=='age'?0.01:undefined}/>
      </label>;
    })}
    {Object.entries(questions).map(([key,[label,...options]])=><label key={key} className="min-w-0 sm:col-span-3">
      {key==='time'?'Preferred training time · Mon–Sat (IST)':label}
      <select className={control} name={key} required defaultValue={answers[key]||''}>
        <option disabled value="">Select an option</option>
        {options.map(option=><option key={option}>{option}</option>)}
      </select>
    </label>)}
    <label className="flex gap-3 sm:col-span-3"><input required className="mt-1 size-5 shrink-0 accent-orange-500" type="checkbox" defaultChecked={answers.consent==='yes'} name="consent" value="yes"/>I agree to Fit Kaizen storing my details and measurements for coaching review and contacting me about this application.</label>
  </div>;
}
