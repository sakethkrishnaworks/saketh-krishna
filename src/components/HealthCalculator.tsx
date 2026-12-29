'use client';

import { useRef, useState } from 'react';
import { Activity, LockKeyhole, ArrowRight, Ruler } from 'lucide-react';
import { calculateHealth } from '../lib/healthCalculator';

export default function HealthCalculator() {
  const [imperial, setImperial] = useState(false);
  const [result, setResult] = useState<ReturnType<typeof calculateHealth> | null>(null);
  const [error, setError] = useState('');
  const output = useRef<HTMLDivElement>(null);
  const length = imperial ? 'in' : 'cm';
  const clear = () => { setResult(null); setError(''); };
  const fields = [
    ['height','Height',length,imperial?'68':'173'],
    ['weight','Weight',imperial?'lb':'kg',imperial?'154':'70'],
    ['waist','Waist (optional)',length,imperial?'32':'81'],
  ];
  return <section className="min-h-screen bg-[#0b0c0b] px-5 pt-28 pb-20 text-white md:pt-36">
    <div className="mx-auto max-w-5xl">
      <p className="flex items-center gap-2 text-sm font-semibold tracking-widest uppercase text-[#d1e8af]"><Activity size={20}/> Fitness tools</p>
      <h1 className="mt-4 font-serif text-5xl font-semibold tracking-tight md:text-7xl">Health calculator</h1>
      <p className="mt-3 max-w-2xl text-base leading-relaxed text-white/80">For adults aged 20 and over. Check your body mass index (BMI) and waist-to-height ratio. These estimates aren’t suitable during pregnancy.</p>
      <div className="mt-8 grid overflow-hidden rounded-3xl border border-white/15 bg-[#191b19] md:grid-cols-2">
        <form key={String(imperial)} autoComplete="off" className="space-y-5 p-5 sm:p-9" onReset={clear} onInput={clear}
          onSubmit={event=>{
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            try {
              setResult(calculateHealth(Number(data.get('height')),Number(data.get('weight')),data.get('waist') ? Number(data.get('waist')) : null,imperial));
              setError('');
              output.current?.focus();
            } catch (err) { setError((err as Error).message); }
          }}>
          <div className="flex rounded-full bg-black/50 p-1" role="group" aria-label="Measurement system">
            {['Metric','Imperial'].map((unit,i)=><button key={unit} type="button" aria-pressed={imperial===!!i}
              onClick={()=>{if(imperial!==!!i){clear();setImperial(!!i);}}}
              className="min-h-11 flex-1 rounded-full font-semibold aria-pressed:bg-white aria-pressed:text-black">{unit}</button>)}
          </div>
          {fields.map(([name,label,unit,example])=><label key={name} className="block font-medium">{label}
            <span className="mt-2 flex items-center rounded-xl border border-white/25 bg-black/25 px-4 focus-within:border-[#d1e8af]">
              <input name={name} type="number" inputMode="decimal" min="0.01" step="any" placeholder={'e.g. '+example} required={name!=='waist'}
                className="min-w-0 flex-1 bg-transparent py-3 text-lg text-white outline-none placeholder:text-white/45"/>
              <span className="text-white/75">{unit}</span>
            </span>
          </label>)}
          <p className="text-sm leading-relaxed text-white/75">Measure halfway between your lowest rib and the top of your hip after breathing out normally.</p>
          {error && <p role="alert" className="text-red-200">{error}</p>}
          <div className="flex gap-4">
            <button className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[#d1e8af] font-bold text-black hover:bg-white">Calculate <ArrowRight size={18}/></button>
            <button type="reset" className="px-2 underline underline-offset-4">Reset</button>
          </div>
          <p className="flex items-center gap-2 text-sm text-white/75"><LockKeyhole size={16}/> Measurements stay on this device.</p>
        </form>
        <div ref={output} tabIndex={-1} aria-live="polite" className="scroll-mt-24 bg-[#f2f4eb] p-6 text-[#182518] outline-none sm:p-10">
          <div className="flex items-center justify-between"><h2 className="font-serif text-4xl font-semibold">Your results</h2><Ruler/></div>
          <div className="my-7 border-y border-black/15 py-6">
            <h3 className="font-semibold">Body mass index</h3>
            <p className="my-2 text-5xl font-semibold tracking-tight">{result ? result.bmi.toFixed(2) : '—'} <span className="text-base font-normal">kg/m²</span></p>
            {result && <p className="mb-3 font-semibold text-[#395733]">{result.category} · CDC adult range</p>}
            <p className="leading-relaxed">BMI compares weight with height. It can’t distinguish muscle from fat. Health risks can occur at lower BMI values for people of South Asian heritage.</p>
          </div>
          <h3 className="font-semibold">Waist-to-height ratio</h3>
          <p className="my-2 text-4xl font-semibold">{result?.ratio?.toFixed(3) ?? '—'}</p>
          <p className="leading-relaxed">{result?.ratio == null ? 'Add a waist measurement to see how it compares with your height.' :
            result.bmi >= 35 ? 'The NICE reference ranges apply only below a BMI of 35.' :
            'Your waist measures '+(result.ratio*100).toFixed(1)+'% of your height. NICE uses half your height as a reference point.'}</p>
          <p className="mt-8 text-sm leading-relaxed">These screening measures don’t diagnose health conditions. A healthcare professional can help interpret your results.</p>
          <div className="mt-4 flex flex-wrap gap-5 text-sm font-semibold underline underline-offset-4">
            <a href="https://www.cdc.gov/bmi/adult-calculator/bmi-categories.html">CDC BMI categories</a>
            <a href="https://www.nice.org.uk/guidance/ng246/resources/overweight-and-obesity-management-pdf-66143959958725#page=37">NICE guidance (PDF)</a>
          </div>
        </div>
      </div>
    </div>
  </section>;
}
