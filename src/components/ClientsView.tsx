'use client';

import { ArrowRight, ArrowUpRight, Quote } from 'lucide-react';
import { ActiveTab } from '../types';
import { ASSET_IMAGES, TESTIMONIALS_DATA } from '../data';

interface ClientsViewProps {
  onNavigate: (tab: ActiveTab) => void;
}

const FACTS = [
  { label: 'Format', value: '1:1' },
  { label: 'Program length', value: '1–6 months' },
  { label: 'Check-ins', value: 'Weekly' },
  { label: 'Support', value: 'WhatsApp' },
];

const TRANSFORMATIONS = [
  {
    name: 'Marcus',
    phase: 'Fat-loss phase',
    before: ASSET_IMAGES.marcusBefore,
    after: ASSET_IMAGES.marcusAfter,
    note: 'Rebuilt his week around batch-cooked proteins, without giving up the meals he grew up on.',
  },
  {
    name: 'Elena',
    phase: 'Recomposition phase',
    before: ASSET_IMAGES.elenaBefore,
    after: ASSET_IMAGES.elenaAfter,
    note: 'Trained around a demanding job with a protocol that survived travel, late nights, and eating out.',
  },
];

const PRINCIPLES = [
  {
    index: '01',
    title: 'No crash diets',
    body: 'Aggressive deficits produce short-term photos and long-term rebounds. We build a pace you can hold.',
  },
  {
    index: '02',
    title: 'Real food first',
    body: 'Indian kitchens, familiar ingredients, and recipes that taste like food — not a punishment.',
  },
  {
    index: '03',
    title: 'Honest accountability',
    body: 'Weekly check-ins mean small drift gets corrected early, before it becomes another restart.',
  },
];

export default function ClientsView({ onNavigate }: ClientsViewProps) {
  const go = (tab: ActiveTab) => {
    onNavigate(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="bg-[#080808] text-white">
      {/* Hero */}
      <section className="border-b border-white/10">
        <div className="mx-auto max-w-[1440px] px-5 pb-14 pt-28 md:px-8 md:pb-20 md:pt-36 lg:px-10">
          <div className="flex items-center gap-3">
            <span className="h-px w-8 bg-white/40" />
            <p className="text-[9px] font-semibold uppercase tracking-[0.34em] text-white/50">
              Client stories
            </p>
          </div>
          <div className="mt-7 grid gap-8 lg:grid-cols-12 lg:items-end">
            <h1 className="max-w-4xl font-serif text-[clamp(2.7rem,6.6vw,5.6rem)] leading-[0.98] tracking-[-0.035em] lg:col-span-8">
              Change you can
              <br />
              <span className="text-white/45">actually keep.</span>
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-white/55 lg:col-span-4">
              No crash phases. No disappearing after the before-and-after. These are people
              who learned to eat, train, and live at a standard they can maintain.
            </p>
          </div>
        </div>

        <div className="mx-auto grid max-w-[1440px] grid-cols-2 border-t border-white/10 md:grid-cols-4">
          {FACTS.map((fact) => (
            <div
              key={fact.label}
              className="border-b border-r border-white/10 px-5 py-6 last:border-r-0 md:px-8 md:py-8"
            >
              <p className="text-[9px] uppercase tracking-[0.22em] text-white/40">{fact.label}</p>
              <p className="mt-2 font-serif text-xl md:text-2xl">{fact.value}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Transformations */}
      <section className="mx-auto max-w-[1440px] px-5 py-16 md:px-8 md:py-24 lg:px-10">
        <div className="flex flex-col gap-4 border-b border-white/10 pb-8 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.3em] text-white/40">
              01 — The work
            </p>
            <h2 className="mt-4 font-serif text-3xl leading-tight tracking-tight md:text-5xl">
              The work, in frames.
            </h2>
          </div>
          <p className="max-w-xs text-[11px] leading-relaxed text-white/40">
            Photos shared with permission. Results depend on consistency, not just the plan.
          </p>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          {TRANSFORMATIONS.map((item) => (
            <article key={item.name} className="border border-white/10 bg-[#0b0b0b]">
              <div className="grid grid-cols-2 gap-px bg-white/10">
                <figure className="relative aspect-[4/5] overflow-hidden bg-[#111111]">
                  <img
                    src={item.before}
                    alt={`${item.name} before`}
                    className="h-full w-full object-cover"
                  />
                  <figcaption className="absolute left-3 top-3 border border-white/25 bg-[#080808]/60 px-2.5 py-1 text-[8px] font-semibold uppercase tracking-[0.2em] text-white/70 backdrop-blur-sm">
                    Before
                  </figcaption>
                </figure>
                <figure className="relative aspect-[4/5] overflow-hidden bg-[#111111]">
                  <img
                    src={item.after}
                    alt={`${item.name} after`}
                    className="h-full w-full object-cover"
                  />
                  <figcaption className="absolute right-3 top-3 bg-white px-2.5 py-1 text-[8px] font-bold uppercase tracking-[0.2em] text-[#080808]">
                    After
                  </figcaption>
                </figure>
              </div>
              <div className="flex flex-col gap-3 p-5 md:flex-row md:items-start md:justify-between md:p-6">
                <div>
                  <h3 className="font-serif text-2xl">{item.name}</h3>
                  <p className="mt-1 text-[9px] uppercase tracking-[0.2em] text-white/40">
                    {item.phase}
                  </p>
                </div>
                <p className="max-w-xs text-[11px] leading-relaxed text-white/50">{item.note}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Testimonials */}
      <section className="border-y border-white/10 bg-[#0b0b0b]">
        <div className="mx-auto max-w-[1440px] px-5 py-16 md:px-8 md:py-24 lg:px-10">
          <p className="text-[9px] font-semibold uppercase tracking-[0.3em] text-white/40">
            02 — In their words
          </p>
          <h2 className="mt-4 max-w-2xl font-serif text-3xl leading-tight tracking-tight md:text-5xl">
            The part that does not fit in a photo.
          </h2>

          <div className="mt-8 grid gap-px overflow-hidden border border-white/10 bg-white/10 md:grid-cols-3">
            {TESTIMONIALS_DATA.map((testimonial, index) => (
              <figure key={testimonial.id} className="flex flex-col bg-[#080808] p-6 md:p-8">
                <div className="flex items-center justify-between">
                  <Quote className="h-6 w-6 text-white/30" aria-hidden="true" />
                  <span className="font-mono text-[9px] text-white/25">0{index + 1}</span>
                </div>
                <blockquote className="mt-6 flex-1 font-serif text-lg leading-relaxed text-white/85">
                  &ldquo;{testimonial.quote}&rdquo;
                </blockquote>
                <figcaption className="mt-8 border-t border-white/10 pt-5">
                  <p className="text-sm text-white">{testimonial.name}</p>
                  <p className="mt-1 text-[9px] uppercase tracking-[0.18em] text-white/40">
                    {testimonial.role}
                  </p>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* Principles */}
      <section className="mx-auto max-w-[1440px] px-5 py-16 md:px-8 md:py-24 lg:px-10">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="text-[9px] font-semibold uppercase tracking-[0.3em] text-white/40">
              03 — The standard
            </p>
            <h2 className="mt-4 font-serif text-3xl leading-tight tracking-tight md:text-5xl">
              What every client gets.
            </h2>
            <button
              onClick={() => go('coaching')}
              className="group mt-7 inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/65 transition-colors hover:text-white"
            >
              See the coaching programs
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
            </button>
          </div>

          <div className="grid gap-px overflow-hidden border border-white/10 bg-white/10 sm:grid-cols-3 lg:col-span-8">
            {PRINCIPLES.map((principle) => (
              <div key={principle.index} className="bg-[#080808] p-6 md:p-8">
                <span className="font-mono text-[10px] tracking-[0.22em] text-white/35">
                  {principle.index}
                </span>
                <h3 className="mt-10 font-serif text-xl leading-snug md:mt-14 md:text-2xl">
                  {principle.title}
                </h3>
                <p className="mt-3 text-[12px] leading-relaxed text-white/50">{principle.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-white/10 bg-[#0b0b0b]">
        <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-8 px-5 py-16 md:flex-row md:items-center md:px-8 md:py-20 lg:px-10">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.3em] text-white/40">
              Your turn
            </p>
            <h2 className="mt-4 max-w-2xl font-serif text-3xl leading-tight tracking-tight md:text-5xl">
              The next story could be yours.
            </h2>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              onClick={() => go('coaching')}
              className="inline-flex items-center justify-center gap-3 bg-white px-7 py-4 text-[10px] font-bold uppercase tracking-[0.18em] text-[#080808] transition-colors hover:bg-[#d4d4d4]"
            >
              Apply for coaching
              <ArrowUpRight className="h-4 w-4" />
            </button>
            <button
              onClick={() => go('cookbooks')}
              className="inline-flex items-center justify-center gap-3 border border-white/25 px-7 py-4 text-[10px] font-bold uppercase tracking-[0.18em] text-white transition-colors hover:border-white hover:bg-white/[0.04]"
            >
              Start with a cookbook
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
