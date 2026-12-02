'use client';

import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Plus,
  Quote,
} from 'lucide-react';
import { ActiveTab, Cookbook, PurchasableProduct } from '../types';
import { ASSET_IMAGES, FAQ_DATA, TESTIMONIALS_DATA } from '../data';
import { cookbookToProduct } from '../lib/products';
import SK from '../../assets/sk.jpg';

interface HomeViewProps {
  onNavigate: (tab: ActiveTab) => void;
  cookbooks: Cookbook[];
  onAddToCart: (product: PurchasableProduct) => void;
  isLoading?: boolean;
}

const METHOD = [
  {
    index: '01',
    title: 'Audit',
    body: 'We start with what is actually on your plate — your schedule, your kitchen, your relationship with food. No generic templates.',
  },
  {
    index: '02',
    title: 'Build',
    body: 'A protocol of high-protein meals you genuinely want to eat, engineered around Indian staples and the time you really have.',
  },
  {
    index: '03',
    title: 'Sustain',
    body: 'Weekly check-ins, honest feedback, and small adjustments. The goal is not a crash. It is a way of eating you keep for life.',
  },
];

const COACHING_INCLUDES = [
  'Weekly 1:1 check-ins and WhatsApp support',
  'Macro-calibrated meals built around your kitchen',
  'Travel, eating-out, and festival strategies',
  'Progress tracking with clear, honest adjustments',
];

export default function HomeView({ onNavigate, cookbooks, onAddToCart, isLoading }: HomeViewProps) {
  const [openFaq, setOpenFaq] = useState<string | null>(FAQ_DATA[0]?.id ?? null);

  const go = (tab: ActiveTab) => {
    onNavigate(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const featured = cookbooks.slice(0, 4);

  return (
    <div className="bg-[#080808] text-white">
      {/* ---------------------------------------------------------------- Hero */}
      <section className="relative border-b border-white/10">
        <div className="mx-auto grid max-w-[1440px] lg:grid-cols-12">
          <div className="flex flex-col justify-center px-5 pb-14 pt-28 md:px-8 md:pt-36 lg:col-span-7 lg:px-10 lg:pb-20 lg:pt-40">
            <div className="flex items-center gap-3">
              <span className="h-px w-8 bg-white/40" />
              <p className="text-[9px] font-semibold uppercase tracking-[0.34em] text-white/50">
                Chef-trained nutrition &middot; Since 2019
              </p>
            </div>

            <h1 className="mt-7 max-w-4xl font-serif text-[clamp(2.9rem,6.2vw,5.5rem)] leading-[0.96] tracking-[-0.035em]">
              Cook like a chef.
              <br />
              <span className="text-white/45">Eat with intention.</span>
            </h1>

            <p className="mt-7 max-w-xl text-sm leading-relaxed text-white/60 md:text-base">
              High-protein recipes and personal coaching built on real Indian food — no
              crash diets, no bland chicken, no guesswork. Just chef-level technique
              applied to the way you actually live.
            </p>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <button
                onClick={() => go('cookbooks')}
                className="group inline-flex items-center justify-center gap-3 bg-white px-7 py-4 text-[10px] font-bold uppercase tracking-[0.18em] text-[#080808] transition-colors hover:bg-[#d4d4d4]"
              >
                Explore the cookbooks
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </button>
              <button
                onClick={() => go('coaching')}
                className="group inline-flex items-center justify-center gap-3 border border-white/25 px-7 py-4 text-[10px] font-bold uppercase tracking-[0.18em] text-white transition-colors hover:border-white hover:bg-white/[0.04]"
              >
                Book a consultation
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </button>
            </div>

            <dl className="mt-12 grid max-w-2xl grid-cols-3 gap-4 border-t border-white/10 pt-6 md:mt-16">
              <div>
                <dt className="text-[9px] uppercase tracking-[0.22em] text-white/40">Experience</dt>
                <dd className="mt-1 font-serif text-base md:text-2xl">10+ years</dd>
              </div>
              <div>
                <dt className="text-[9px] uppercase tracking-[0.22em] text-white/40">Library</dt>
                <dd className="mt-1 font-serif text-base md:text-2xl">3 cookbooks</dd>
              </div>
              <div>
                <dt className="text-[9px] uppercase tracking-[0.22em] text-white/40">Coaching</dt>
                <dd className="mt-1 font-serif text-base md:text-2xl">1:1 worldwide</dd>
              </div>
            </dl>
          </div>

          {/* Portrait */}
          <div className="relative min-h-[420px] border-t border-white/10 sm:min-h-[540px] lg:col-span-5 lg:min-h-0 lg:border-l lg:border-t-0">
            <img
              src={SK.src}
              alt="Saketh Krishna in the kitchen"
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#080808] via-[#080808]/10 to-transparent" />
            <div className="absolute inset-x-0 top-20 flex items-center justify-between p-5 md:top-24 md:p-7">
              <span className="border border-white/25 bg-[#080808]/50 px-3 py-1.5 text-[8px] font-semibold uppercase tracking-[0.26em] text-white/80 backdrop-blur-sm">
                The Bare Kitchen Method
              </span>
              <span className="border border-white/20 bg-[#080808]/45 px-2 py-1 font-mono text-[9px] tracking-[0.18em] text-white/70 backdrop-blur-sm">
                SK / 001
              </span>
            </div>
            <div className="absolute inset-x-0 bottom-0 p-5 md:p-7">
              <div className="border border-white/15 bg-[#080808]/75 p-4 backdrop-blur-md md:p-5">
                <p className="font-serif text-lg leading-snug md:text-xl">
                  &ldquo;Knowing how to cook is not the same as knowing how to eat.&rdquo;
                </p>
                <p className="mt-2 text-[9px] uppercase tracking-[0.24em] text-white/45">
                  Saketh Krishna &middot; Founder
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ Cookbooks */}
      <section className="mx-auto max-w-[1440px] px-5 py-16 md:px-8 md:py-24 lg:px-10">
        <div className="flex flex-col gap-6 border-b border-white/10 pb-8 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.3em] text-white/40">
              01 — The Library
            </p>
            <h2 className="mt-4 max-w-2xl font-serif text-3xl leading-tight tracking-tight md:text-5xl">
              Cookbooks built for the way you actually eat.
            </h2>
          </div>
          <button
            onClick={() => go('cookbooks')}
            className="group inline-flex w-fit items-center gap-2 border-b border-white/30 pb-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/65 transition-colors hover:border-white hover:text-white"
          >
            View the full library
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
          </button>
        </div>

        <div className="mt-8 grid gap-px overflow-hidden border border-white/10 bg-white/10 sm:grid-cols-2 lg:grid-cols-4">
          {isLoading
            ? Array.from({ length: 4 }).map((_, index) => (
                <div key={`skeleton-${index}`} className="bg-[#0b0b0b] p-4">
                  <div className="aspect-[4/5] animate-pulse bg-white/[0.06]" />
                  <div className="mt-5 h-3 w-2/3 animate-pulse bg-white/[0.06]" />
                  <div className="mt-3 h-3 w-1/3 animate-pulse bg-white/[0.06]" />
                </div>
              ))
            : featured.map((book, index) => (
                <article key={book.id} className="group flex flex-col bg-[#0b0b0b]">
                  <button
                    onClick={() => go('cookbooks')}
                    className="relative block aspect-[4/5] w-full overflow-hidden bg-[#111111] text-left"
                    aria-label={`View ${book.title}`}
                  >
                    <img
                      src={book.image}
                      alt={book.title}
                      className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#080808]/70 via-transparent to-transparent opacity-70" />
                    {book.tag && (
                      <span className="absolute left-4 top-4 bg-white px-2.5 py-1 text-[8px] font-bold uppercase tracking-[0.18em] text-[#080808]">
                        {book.tag}
                      </span>
                    )}
                    <span className="absolute bottom-4 right-4 flex h-9 w-9 items-center justify-center rounded-full border border-white/30 bg-[#080808]/40 text-white backdrop-blur-sm transition-colors group-hover:bg-white group-hover:text-[#080808]">
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                    <span className="absolute bottom-5 left-4 font-mono text-[9px] tracking-[0.2em] text-white/60">
                      0{index + 1}
                    </span>
                  </button>

                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-[8px] font-semibold uppercase tracking-[0.22em] text-white/40">
                      Digital edition
                    </p>
                    <h3 className="mt-2 font-serif text-lg leading-snug md:text-xl">{book.title}</h3>
                    <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-white/45">
                      {book.description}
                    </p>

                    <div className="mt-auto flex items-center justify-between border-t border-white/10 pt-4">
                      <div className="flex items-baseline gap-2">
                        <span className="font-serif text-xl">₹{book.price.toLocaleString('en-IN')}</span>
                        {book.oldPrice && (
                          <span className="text-[10px] text-white/35 line-through">
                            ₹{book.oldPrice.toLocaleString('en-IN')}
                          </span>
                        )}
                      </div>
                      <button
                        onClick={() => onAddToCart(cookbookToProduct(book))}
                        className="flex h-9 w-9 items-center justify-center border border-white/20 text-white transition-colors hover:border-white hover:bg-white hover:text-[#080808]"
                        aria-label={`Add ${book.title} to cart`}
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
        </div>
      </section>

      {/* -------------------------------------------------------------- Method */}
      <section className="border-y border-white/10 bg-[#0b0b0b]">
        <div className="mx-auto max-w-[1440px] px-5 py-16 md:px-8 md:py-24 lg:px-10">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="text-[9px] font-semibold uppercase tracking-[0.3em] text-white/40">
                02 — The Method
              </p>
              <h2 className="mt-4 font-serif text-3xl leading-tight tracking-tight md:text-5xl">
                Precision without the punishment.
              </h2>
              <p className="mt-5 max-w-sm text-sm leading-relaxed text-white/55">
                The Bare Kitchen Method takes the discipline of a professional kitchen and
                turns it into something you can run from a normal home.
              </p>
              <button
                onClick={() => go('about')}
                className="group mt-7 inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/65 transition-colors hover:text-white"
              >
                Read the full story
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </button>
            </div>

            <div className="grid gap-px overflow-hidden border border-white/10 bg-white/10 sm:grid-cols-3 lg:col-span-8">
              {METHOD.map((step) => (
                <div key={step.index} className="bg-[#080808] p-6 md:p-8">
                  <span className="font-mono text-[10px] tracking-[0.22em] text-white/35">
                    {step.index}
                  </span>
                  <h3 className="mt-10 font-serif text-2xl md:mt-16 md:text-3xl">{step.title}</h3>
                  <p className="mt-3 text-[12px] leading-relaxed text-white/50">{step.body}</p>
                  <div className="mt-8 h-px w-8 bg-white/25" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ Coaching */}
      <section className="mx-auto max-w-[1440px] px-5 py-16 md:px-8 md:py-24 lg:px-10">
        <div className="grid overflow-hidden border border-white/10 lg:grid-cols-2">
          <div className="relative min-h-[360px] bg-[#111111] sm:min-h-[480px] lg:min-h-[620px]">
            <img
              src={ASSET_IMAGES.athleticHero}
              alt="Coaching client in training"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#080808]/70 to-transparent" />
            <div className="absolute bottom-6 left-6 right-6 flex items-end justify-between gap-4">
              <div>
                <p className="text-[8px] font-semibold uppercase tracking-[0.26em] text-white/55">
                  Private coaching
                </p>
                <p className="mt-2 font-serif text-2xl leading-tight text-white">
                  Built one person
                  <br />
                  at a time.
                </p>
              </div>
              <span className="font-mono text-[9px] tracking-[0.2em] text-white/45">SK / 002</span>
            </div>
          </div>

          <div className="flex flex-col justify-center bg-[#0b0b0b] p-6 md:p-12 lg:p-16">
            <p className="text-[9px] font-semibold uppercase tracking-[0.3em] text-white/40">
              03 — 1:1 Coaching
            </p>
            <h2 className="mt-4 max-w-lg font-serif text-3xl leading-tight tracking-tight md:text-5xl">
              Your goals. Your kitchen. A plan that fits.
            </h2>
            <p className="mt-5 max-w-md text-sm leading-relaxed text-white/55">
              This is not a PDF and a good-luck message. It is direct access, weekly
              accountability, and a nutrition protocol that changes as your life changes.
            </p>

            <ul className="mt-7 space-y-3">
              {COACHING_INCLUDES.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm text-white/70">
                  <Check className="mt-0.5 h-4 w-4 flex-none text-white" />
                  {item}
                </li>
              ))}
            </ul>

            <div className="mt-9 flex flex-col gap-4 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[9px] uppercase tracking-[0.2em] text-white/40">Programs from</p>
                <p className="mt-1 font-serif text-2xl">₹7,500 <span className="text-sm text-white/45">/ month</span></p>
              </div>
              <button
                onClick={() => go('coaching')}
                className="inline-flex items-center justify-center gap-3 bg-white px-7 py-4 text-[10px] font-bold uppercase tracking-[0.18em] text-[#080808] transition-colors hover:bg-[#d4d4d4]"
              >
                Apply for coaching
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------- Testimonials */}
      <section className="border-y border-white/10 bg-[#0b0b0b]">
        <div className="mx-auto max-w-[1440px] px-5 py-16 md:px-8 md:py-24 lg:px-10">
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.3em] text-white/40">
                04 — The Clients
              </p>
              <h2 className="mt-4 max-w-2xl font-serif text-3xl leading-tight tracking-tight md:text-5xl">
                Results you can live with.
              </h2>
            </div>
            <button
              onClick={() => go('clients')}
              className="group inline-flex w-fit items-center gap-2 border-b border-white/30 pb-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/65 transition-colors hover:border-white hover:text-white"
            >
              Meet the clients
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
            </button>
          </div>

          <div className="mt-8 grid gap-px overflow-hidden border border-white/10 bg-white/10 md:grid-cols-3">
            {TESTIMONIALS_DATA.map((testimonial, index) => (
              <figure key={testimonial.id} className="flex flex-col bg-[#080808] p-6 md:p-8">
                <Quote className="h-6 w-6 text-white/30" aria-hidden="true" />
                <blockquote className="mt-5 flex-1 font-serif text-lg leading-relaxed text-white/85">
                  &ldquo;{testimonial.quote}&rdquo;
                </blockquote>
                <figcaption className="mt-8 flex items-center gap-3 border-t border-white/10 pt-5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 text-[10px] font-bold tracking-wider text-white/70">
                    {testimonial.initials}
                  </span>
                  <div>
                    <p className="text-sm text-white">{testimonial.name}</p>
                    <p className="mt-0.5 text-[9px] uppercase tracking-[0.18em] text-white/40">
                      {testimonial.role}
                    </p>
                  </div>
                  <span className="ml-auto font-mono text-[9px] text-white/25">0{index + 1}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- FAQ */}
      <section className="mx-auto max-w-[1440px] px-5 py-16 md:px-8 md:py-24 lg:px-10">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-[9px] font-semibold uppercase tracking-[0.3em] text-white/40">
              05 — Questions
            </p>
            <h2 className="mt-4 max-w-sm font-serif text-3xl leading-tight tracking-tight md:text-5xl">
              Everything you might be wondering.
            </h2>
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-white/50">
              Still unsure which path is right? A consultation is the fastest way to get a
              straight answer.
            </p>
            <button
              onClick={() => go('coaching')}
              className="group mt-6 inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/65 transition-colors hover:text-white"
            >
              Ask in a consultation
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </button>
          </div>

          <div className="border-t border-white/10 lg:col-span-7">
            {FAQ_DATA.map((faq) => {
              const open = openFaq === faq.id;
              return (
                <div key={faq.id} className="border-b border-white/10">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? null : faq.id)}
                    aria-expanded={open}
                    className="flex w-full items-center justify-between gap-6 py-5 text-left"
                  >
                    <span className="font-serif text-lg leading-snug text-white/85 md:text-xl">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 flex-none text-white/50 transition-transform duration-300 ${
                        open ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  <div
                    className={`grid transition-all duration-300 ease-out ${
                      open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p className="max-w-xl pb-6 pr-8 text-sm leading-relaxed text-white/50">
                        {faq.answer}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ Final CTA */}
      <section className="relative overflow-hidden border-t border-white/10">
        <img
          src={ASSET_IMAGES.ctaTexture}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover opacity-20"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#080808] via-[#080808]/80 to-[#080808]/60" />
        <div className="relative mx-auto flex max-w-[1440px] flex-col items-center px-5 py-20 text-center md:px-8 md:py-28 lg:px-10">
          <p className="text-[9px] font-semibold uppercase tracking-[0.34em] text-white/45">
            The next chapter
          </p>
          <h2 className="mt-6 max-w-4xl font-serif text-4xl leading-[1.02] tracking-[-0.03em] md:text-6xl lg:text-7xl">
            Stop guessing.
            <br />
            <span className="text-white/45">Start cooking with intent.</span>
          </h2>
          <p className="mt-6 max-w-lg text-sm leading-relaxed text-white/55">
            Whether you start with a cookbook or a private consultation, the first step is
            the same: decide to do this properly.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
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
              Browse the cookbooks
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
