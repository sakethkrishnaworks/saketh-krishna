import {Tag} from 'lucide-react';
import type {Choice} from '../lib/coachingJourney';
import {money} from '../lib/coachingJourney';

export function PlanOffer({season}:{season:Choice['season']}) {
  if (!season) return null;
  return <span className="inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 font-sans">
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-orange-200 px-2.5 py-1.5 text-xs font-bold leading-4 text-neutral-950">
      <Tag size={14} aria-hidden className="shrink-0"/>
      <span className="min-w-0 [overflow-wrap:anywhere]">{season.label} · {season.percent}% off</span>
    </span>
    <s className="text-sm font-medium text-white/80">{money(season.original)}</s>
  </span>;
}

export function PriceTag({label}:{label:string}){
  return <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-orange-200 px-3 py-1 text-xs font-bold leading-5 text-neutral-950">
    <Tag size={14} aria-hidden className="shrink-0"/>{label}
  </span>;
}
