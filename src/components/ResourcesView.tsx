'use client';

import { useSiteContent } from './SiteContentProvider';
import { useEffect, useState } from 'react';
import { Calculator, Check, ListChecks, RotateCcw, ShoppingBasket } from 'lucide-react';


type ResourceTab = 'calculators' | 'grocery' | 'prep';
type CalculatorKind = 'protein' | 'bmi' | 'calories';

function useChecklist(key: string, items: string[]) {
  const [checked, setChecked] = useState<boolean[]>(() => {
    try {
      const saved = localStorage.getItem(key);
      if (saved) {
        const parsed = JSON.parse(saved) as boolean[];
        if (Array.isArray(parsed) && parsed.length === items.length) return parsed;
      }
    } catch { /* start fresh */ }
    return items.map(() => false);
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(checked));
    } catch { /* storage unavailable */ }
  }, [checked, key]);

  return { checked, setChecked };
}

function ChecklistBlock({ storageKey, items, doneLabel }: { storageKey: string; items: string[]; doneLabel: string }) {
  const { content: site } = useSiteContent();
  const copy = site.pages.Resources;
  const { checked, setChecked } = useChecklist(storageKey, items);
  const done = checked.filter(Boolean).length;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <span className="font-sans text-xs text-[#a3a3a3]">{done} {copy.of} {items.length} {doneLabel}</span>
        <button
          type="button"
          onClick={() => setChecked(items.map(() => false))}
          className="inline-flex items-center gap-1 font-sans text-[10px] font-bold tracking-wider uppercase text-[#a3a3a3] hover:text-white transition-colors"
        >
          <RotateCcw className="w-3 h-3" /> {copy.reset} </button>
      </div>
      <div className="flex flex-col gap-2.5">
        {items.map((item, index) => (
          <button
            key={item}
            type="button"
            onClick={() => setChecked(checked.map((value, i) => (i === index ? !value : value)))}
            aria-pressed={checked[index]}
            className={`flex items-center gap-3 px-4 py-3.5 rounded-xl border text-left transition-all active:scale-[0.99] ${
              checked[index]
                ? 'bg-white/10 border-white/30'
                : 'bg-[#111111] border-[#262626] hover:border-[#ffffff]/30'
            }`}
          >
            <span className={`w-5 h-5 rounded-md border flex items-center justify-center flex-shrink-0 transition-all ${
              checked[index] ? 'bg-white border-white' : 'border-[#404040]'
            }`}>
              {checked[index] && <Check className="w-3.5 h-3.5 text-white" />}
            </span>
            <span className={`font-sans text-sm ${checked[index] ? 'text-white/40 line-through' : 'text-white'}`}>
              {item}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function NumberField({ label, value, onChange, min, max, suffix }: {
  label: string; value: string; onChange: (value: string) => void; min?: number; max?: number; suffix?: string;
}) {
  return (
    <label className="block">
      <span className="font-sans text-[9px] font-bold text-[#a3a3a3] tracking-wider uppercase block mb-1.5">{label}</span>
      <div className="flex items-center bg-[#080808] border border-[#262626] rounded-lg px-4 focus-within:border-[#ffffff] transition-colors">
        <input
          type="number"
          inputMode="decimal"
          value={value}
          min={min}
          max={max}
          onChange={(e) => onChange(e.target.value)}
          className="w-full bg-transparent text-white font-sans text-sm py-3 focus:outline-none"
        />
        {suffix && <span className="font-sans text-xs text-[#a3a3a3] ml-2 flex-shrink-0">{suffix}</span>}
      </div>
    </label>
  );
}

function SelectField({ label, value, onChange, options }: {
  label: string; value: string; onChange: (value: string) => void; options: Array<{ value: string; label: string }>;
}) {
  return (
    <label className="block">
      <span className="font-sans text-[9px] font-bold text-[#a3a3a3] tracking-wider uppercase block mb-1.5">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-[#080808] border border-[#262626] text-white rounded-lg px-4 py-3 font-sans text-sm focus:outline-none focus:border-[#ffffff]"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}

function ResultCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-5 rounded-xl bg-[#ffffff]/10 border border-[#ffffff]/30 p-5 text-center">
      {children}
    </div>
  );
}

function ProteinCalculator() {
  const { content: site } = useSiteContent();
  const copy = site.pages.Resources;
  const [weight, setWeight] = useState('70');
  const [goal, setGoal] = useState('loss');
  const kg = Number(weight);
  const factor = goal === 'gain' ? 2.0 : goal === 'maintain' ? 1.6 : 1.8;
  const valid = Number.isFinite(kg) && kg > 20 && kg < 300;
  const grams = valid ? Math.round(kg * factor) : 0;

  return (
    <div>
      <div className="grid grid-cols-2 gap-4">
        <NumberField label={copy.bodyWeight} value={weight} onChange={setWeight} min={20} max={300} suffix="kg" />
        <SelectField label={copy.goal} value={goal} onChange={setGoal} options={[
          { value: 'loss', label: copy.fatLoss },
          { value: 'gain', label: copy.muscleGain },
          { value: 'maintain', label: copy.maintain },
        ]} />
      </div>
      {valid && (
        <ResultCard>
          <p className="font-serif text-3xl font-bold text-white">{grams}{copy.g}</p>
          <p className="font-sans text-xs text-[#ffffff] mt-1">{copy.proteinPerDay}{Math.round(grams / 4)}{copy.gPerMealAcross4}</p>
        </ResultCard>
      )}
    </div>
  );
}

function BmiCalculator() {
  const { content: site } = useSiteContent();
  const copy = site.pages.Resources;
  const [height, setHeight] = useState('170');
  const [weight, setWeight] = useState('70');
  const cm = Number(height);
  const kg = Number(weight);
  const valid = Number.isFinite(cm) && cm > 100 && cm < 250 && Number.isFinite(kg) && kg > 20 && kg < 300;
  const bmi = valid ? kg / ((cm / 100) ** 2) : 0;
  const category = !valid ? '' : bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Healthy' : bmi < 30 ? 'Overweight' : 'Obese';

  return (
    <div>
      <div className="grid grid-cols-2 gap-4">
        <NumberField label={copy.height} value={height} onChange={setHeight} min={100} max={250} suffix="cm" />
        <NumberField label={copy.weight} value={weight} onChange={setWeight} min={20} max={300} suffix="kg" />
      </div>
      {valid && (
        <ResultCard>
          <p className="font-serif text-3xl font-bold text-white">{bmi.toFixed(1)}</p>
          <p className="font-sans text-xs text-[#ffffff] mt-1">{category} {copy.range}</p>
        </ResultCard>
      )}
    </div>
  );
}

function CalorieCalculator() {
  const { content: site } = useSiteContent();
  const copy = site.pages.Resources;
  const [age, setAge] = useState('30');
  const [sex, setSex] = useState('male');
  const [height, setHeight] = useState('170');
  const [weight, setWeight] = useState('70');
  const [activity, setActivity] = useState('moderate');
  const [goal, setGoal] = useState('loss');

  const a = Number(age);
  const cm = Number(height);
  const kg = Number(weight);
  const valid = [a, cm, kg].every(Number.isFinite) && a > 10 && a < 100 && cm > 100 && cm < 250 && kg > 20 && kg < 300;
  const bmr = sex === 'male' ? 10 * kg + 6.25 * cm - 5 * a + 5 : 10 * kg + 6.25 * cm - 5 * a - 161;
  const factors: Record<string, number> = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725 };
  const offsets: Record<string, number> = { loss: -400, maintain: 0, gain: 300 };
  const target = valid ? Math.round(bmr * (factors[activity] ?? 1.55) + (offsets[goal] ?? 0)) : 0;

  return (
    <div>
      <div className="grid grid-cols-2 gap-4">
        <NumberField label={copy.age} value={age} onChange={setAge} min={10} max={100} suffix="yrs" />
        <SelectField label={copy.sex} value={sex} onChange={setSex} options={[
          { value: 'male', label: copy.male },
          { value: 'female', label: copy.female },
        ]} />
        <NumberField label={copy.height} value={height} onChange={setHeight} min={100} max={250} suffix="cm" />
        <NumberField label={copy.weight} value={weight} onChange={setWeight} min={20} max={300} suffix="kg" />
        <SelectField label={copy.activity} value={activity} onChange={setActivity} options={[
          { value: 'sedentary', label: copy.sedentary },
          { value: 'light', label: copy.light13Days },
          { value: 'moderate', label: copy.moderate35Days },
          { value: 'active', label: copy.athletic67Days },
        ]} />
        <SelectField label={copy.goal} value={goal} onChange={setGoal} options={[
          { value: 'loss', label: copy.fatLoss },
          { value: 'maintain', label: copy.maintain },
          { value: 'gain', label: copy.muscleGain },
        ]} />
      </div>
      {valid && (
        <ResultCard>
          <p className="font-serif text-3xl font-bold text-white">{target.toLocaleString('en-IN')}</p>
          <p className="font-sans text-xs text-[#ffffff] mt-1">{copy.kcalPerDayTarget}</p>
        </ResultCard>
      )}
    </div>
  );
}

export default function ResourcesView() {
  const { content: site } = useSiteContent();
  const copy = site.pages.Resources;
  const [tab, setTab] = useState<ResourceTab>('calculators');
  const [calculator, setCalculator] = useState<CalculatorKind>('protein');

  const tabs: Array<{ id: ResourceTab; label: string; icon: typeof Calculator }> = [
    { id: 'calculators', label: copy.calculators, icon: Calculator },
    { id: 'grocery', label: copy.groceryList, icon: ShoppingBasket },
    { id: 'prep', label: copy.prepChecklist, icon: ListChecks },
  ];

  return (
    <div className="min-h-screen bg-[#080808] px-5 pb-16 pt-28 safe-bottom md:px-8 md:pt-36 lg:px-10">
      <div className="mx-auto max-w-4xl">
        <div className="mb-10 border-b border-white/10 pb-8">
          <p className="text-[9px] font-semibold uppercase tracking-[0.3em] text-white/40">{copy.freeResources}</p>
          <h1 className="mt-4 font-serif text-4xl leading-tight tracking-tight text-white md:text-5xl">{copy.toolsToPlanYourWeek} </h1>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/50">{copy.simpleCalculatorsAndChecklistsTo}</p>
        </div>

        <div className="mb-6 grid grid-cols-3 gap-2">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex min-w-0 items-center justify-center gap-1 px-1.5 py-2.5 rounded-lg font-sans text-[10px] font-bold tracking-wide uppercase transition-all sm:gap-1.5 sm:px-2 sm:tracking-wider ${
                tab === id
                  ? 'bg-[#ffffff] text-[#080808]'
                  : 'bg-[#111111] text-[#a3a3a3] border border-[#262626] hover:text-white'
              }`}
            >
              <Icon className="hidden w-3.5 h-3.5 flex-none sm:block" aria-hidden="true" />
              <span className="leading-tight">{label}</span>
            </button>
          ))}
        </div>

        {tab === 'calculators' && (
          <div>
            <div className="flex gap-2 mb-5">
              {(['protein', 'bmi', 'calories'] as CalculatorKind[]).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setCalculator(kind)}
                  className={`flex-1 px-2 py-2 rounded-lg font-sans text-[10px] font-semibold tracking-wider uppercase transition-all ${
                    calculator === kind
                      ? 'bg-[#ffffff]/15 text-[#ffffff] border border-[#ffffff]/40'
                      : 'bg-[#111111] text-[#a3a3a3] border border-[#262626] hover:text-white'
                  }`}
                >
                  {kind === 'protein' ? 'Protein' : kind === 'bmi' ? 'BMI' : 'Calories'}
                </button>
              ))}
            </div>
            <div className="bg-[#111111] border border-[#262626] rounded-xl p-5">
              {calculator === 'protein' && <ProteinCalculator />}
              {calculator === 'bmi' && <BmiCalculator />}
              {calculator === 'calories' && <CalorieCalculator />}
              <p className="font-sans text-[10px] text-[#a3a3a3] mt-4 text-center">{copy.estimatesForPlanningNotMedical} </p>
            </div>
          </div>
        )}

        {tab === 'grocery' && (
          <ChecklistBlock storageKey="saketh_grocery" items={copy.groceryItems.split('\n').filter(Boolean)} doneLabel={copy.inTheCart} />
        )}

        {tab === 'prep' && (
          <ChecklistBlock storageKey="saketh_prep" items={copy.mealPrepItems.split('\n').filter(Boolean)} doneLabel={copy.done} />
        )}
      </div>
    </div>
  );
}
