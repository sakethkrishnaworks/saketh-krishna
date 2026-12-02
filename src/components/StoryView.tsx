import { ArrowRight, ArrowUpRight, Award, Heart, Quote, ShieldCheck } from 'lucide-react';
import { ActiveTab } from '../types';
import { ASSET_IMAGES } from '../data';

interface StoryViewProps {
  onNavigate: (tab: ActiveTab) => void;
}

const CREDENTIALS = [
  { label: 'Background', value: 'Pastry chef' },
  { label: 'Focus', value: 'Protein-first' },
  { label: 'Community', value: '@barekitchenco' },
];

const VALUES = [
  {
    icon: Heart,
    title: 'Chef-level taste',
    body: 'Trained pastry techniques applied to healthy cooking. Every bite is intentional, never an afterthought.',
  },
  {
    icon: Award,
    title: 'Protein-first',
    body: '40g+ protein per meal without the blandness. Designed for muscle, satiety, and food you look forward to.',
  },
  {
    icon: ShieldCheck,
    title: 'Real-life practical',
    body: 'Built for solo cooks, students, and busy professionals. Meal prep that actually fits your week.',
  },
];

export default function StoryView({ onNavigate }: StoryViewProps) {
  const go = (tab: ActiveTab) => {
    onNavigate(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="bg-[#080808] text-white">
      {/* Hero */}
      <section className="border-b border-white/10">
        <div className="mx-auto grid max-w-[1440px] px-5 pb-14 pt-28 md:px-8 md:pb-20 md:pt-36 lg:grid-cols-12 lg:px-10">
          <div className="flex flex-col justify-center lg:col-span-7 lg:pr-12">
            <div className="flex items-center gap-3">
              <span className="h-px w-8 bg-white/40" />
              <p className="text-[9px] font-semibold uppercase tracking-[0.34em] text-white/50">
                The story
              </p>
            </div>
            <h1 className="mt-7 max-w-3xl font-serif text-[clamp(2.7rem,6.4vw,5.4rem)] leading-[0.98] tracking-[-0.035em]">
              From pastry chef
              <br />
              <span className="text-white/45">to a kitchen that heals.</span>
            </h1>
            <p className="mt-7 max-w-xl text-sm leading-relaxed text-white/60 md:text-base">
              Saketh spent years making beautiful food for other people while his own
              health quietly fell apart. The fix was not a diet. It was learning to apply
              chef-level discipline to the plate in front of him.
            </p>
          </div>

          <div className="relative mt-10 min-h-[380px] overflow-hidden border border-white/10 lg:col-span-5 lg:mt-0 lg:min-h-[520px]">
            <img
              src={ASSET_IMAGES.readStory}
              alt="Chef Saketh Krishna"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#080808]/80 via-transparent to-transparent" />
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5">
              <div>
                <p className="text-[8px] font-semibold uppercase tracking-[0.24em] text-white/55">
                  Founder profile
                </p>
                <p className="mt-1 font-serif text-xl">Chef Saketh Krishna</p>
              </div>
              <span className="font-mono text-[9px] tracking-[0.2em] text-white/45">SK / 003</span>
            </div>
          </div>
        </div>

        <div className="mx-auto grid max-w-[1440px] grid-cols-1 border-t border-white/10 sm:grid-cols-3">
          {CREDENTIALS.map((item) => (
            <div
              key={item.label}
              className="border-b border-white/10 px-5 py-6 last:border-b-0 sm:border-b-0 sm:border-r sm:last:border-r-0 md:px-8 md:py-7"
            >
              <p className="text-[9px] uppercase tracking-[0.22em] text-white/40">{item.label}</p>
              <p className="mt-2 font-serif text-xl md:text-2xl">{item.value}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Story body */}
      <section className="mx-auto max-w-[1440px] px-5 py-16 md:px-8 md:py-24 lg:px-10">
        <div className="grid gap-12 lg:grid-cols-12">
          <aside className="lg:col-span-4">
            <div className="lg:sticky lg:top-28">
              <p className="text-[9px] font-semibold uppercase tracking-[0.3em] text-white/40">
                01 — The turn
              </p>
              <p className="mt-5 max-w-xs font-serif text-2xl leading-snug text-white/75">
                &ldquo;I could make a croissant blindfolded, but I could not fuel my own
                body through a day without crashing.&rdquo;
              </p>
              <div className="mt-8 h-px w-12 bg-white/25" />
              <p className="mt-5 text-[10px] uppercase leading-relaxed tracking-[0.18em] text-white/35">
                Saketh Krishna
                <br />
                Founder, Bare Kitchen
              </p>
            </div>
          </aside>

          <div className="space-y-6 text-sm leading-relaxed text-white/60 md:text-[15px] lg:col-span-7 lg:col-start-6">
            <p className="first-letter:float-left first-letter:mr-3 first-letter:font-serif first-letter:text-6xl first-letter:leading-[0.8] first-letter:text-white">
              Saketh was a pastry chef. He spent years in professional kitchens where butter,
              sugar, and cream were the foundation of everything beautiful. He could plate a
              dessert that looked like art. But behind the counter, his own health was falling
              apart.
            </p>
            <p>
              Long hours, erratic eating, and a body running on caffeine and leftover pastry —
              it caught up. He hit a point where he looked in the mirror and did not recognise
              himself. That is when he realised: knowing how to cook is not the same as knowing
              how to eat.
            </p>

            <blockquote className="my-10 border-l border-white/30 py-2 pl-6 md:pl-8">
              <Quote className="h-6 w-6 text-white/25" aria-hidden="true" />
              <p className="mt-3 font-serif text-xl leading-relaxed text-white/85 md:text-2xl">
                So he went back to the basics. He took his culinary training and applied it to
                himself — not with deprivation, but with precision.
              </p>
            </blockquote>

            <p>
              He learned to reverse-engineer the flavours he loved into meals that worked for
              fat loss. The same techniques that made pastries indulgent could make chicken
              breast exciting. The same knife skills could turn meal prep into a ritual, not a
              chore.
            </p>

            <h2 className="pt-4 font-serif text-2xl text-white md:text-3xl">
              From his kitchen to yours
            </h2>
            <p>
              Saketh started posting his meals online. No fancy studio, just his stovetop and a
              phone camera. High-protein Indian food that did not look like hospital fare. Dosa
              with 30g of protein. Air fryer chicken that was actually juicy. Curries that fit
              macros without losing soul. The response was overwhelming — thousands of people
              living alone, working full-time, or juggling college and fitness, all asking the
              same thing: <em className="text-white/80">&ldquo;Can you teach me?&rdquo;</em>
            </p>
            <p>
              That became the mission. Not just recipes, but a system. He built @barekitchenco
              as a way to bring chef-level thinking into everyday cooking for people who do not
              have hours to spend in the kitchen. Every recipe is designed to be meal-prep
              friendly, high in protein, and low in effort — because if it is not easy, you will
              not stick with it.
            </p>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="border-y border-white/10 bg-[#0b0b0b]">
        <div className="mx-auto max-w-[1440px] px-5 py-16 md:px-8 md:py-24 lg:px-10">
          <div className="flex flex-col gap-4 border-b border-white/10 pb-8 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.3em] text-white/40">
                02 — The standard
              </p>
              <h2 className="mt-4 font-serif text-3xl leading-tight tracking-tight md:text-5xl">
                Three things every recipe has to earn.
              </h2>
            </div>
          </div>

          <div className="mt-8 grid gap-px overflow-hidden border border-white/10 bg-white/10 md:grid-cols-3">
            {VALUES.map((value) => {
              const Icon = value.icon;
              return (
                <div key={value.title} className="bg-[#080808] p-6 md:p-8">
                  <Icon className="h-5 w-5 text-white/70" aria-hidden="true" />
                  <h3 className="mt-10 font-serif text-2xl md:mt-16">{value.title}</h3>
                  <p className="mt-3 text-[12px] leading-relaxed text-white/50">{value.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-8 px-5 py-16 md:flex-row md:items-center md:px-8 md:py-20 lg:px-10">
        <div>
          <p className="text-[9px] font-semibold uppercase tracking-[0.3em] text-white/40">
            Work with Saketh
          </p>
          <h2 className="mt-4 max-w-2xl font-serif text-3xl leading-tight tracking-tight md:text-5xl">
            Bring chef-level thinking into your kitchen.
          </h2>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            onClick={() => go('coaching')}
            className="inline-flex items-center justify-center gap-3 bg-white px-7 py-4 text-[10px] font-bold uppercase tracking-[0.18em] text-[#080808] transition-colors hover:bg-[#d4d4d4]"
          >
            Book a consultation
            <ArrowUpRight className="h-4 w-4" />
          </button>
          <button
            onClick={() => go('cookbooks')}
            className="inline-flex items-center justify-center gap-3 border border-white/25 px-7 py-4 text-[10px] font-bold uppercase tracking-[0.18em] text-white transition-colors hover:border-white hover:bg-white/[0.04]"
          >
            Explore the library
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>
    </div>
  );
}
