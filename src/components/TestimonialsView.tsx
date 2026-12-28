'use client';

import { useEffect, useRef, useState } from 'react';
import { publishedFeedback, storyPhotos } from '../lib/clientStories';
import { ArrowRight, ArrowUpRight, Quote, Maximize2, X } from 'lucide-react';
import { ActiveTab } from '../types';
import { useSiteContent } from './SiteContentProvider';
import SmartImage from './SmartImage';

interface TestimonialsViewProps {
  onNavigate: (tab: ActiveTab) => void;
}

export default function TestimonialsView({ onNavigate }: TestimonialsViewProps) {
  const { content } = useSiteContent();
  const copy = content.pages.Clients;
  const clients = content.clients;
  const stories = content.clientStories.filter(item => item.visible).map(item => ({ ...item, images: storyPhotos(item) }));
  const count = publishedFeedback(content.clientStories,content.testimonials).entries.length;
  const [selected, setSelected] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const current = stories.find(item => item.id === selected);

  useEffect(() => {
    if (!current) return;
    const modal = dialog.current!;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    modal.showModal();
    return () => {
      modal.close();
      document.body.style.overflow = overflow;
    };
  }, [current?.id]);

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
            <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-white/80">
              {clients.eyebrow}{count>0 && ' · '+count}
            </p>
          </div>
          <div className="mt-7 grid gap-8 lg:grid-cols-12 lg:items-end">
            <h1 className="max-w-4xl font-serif text-[clamp(2.7rem,6.6vw,5.6rem)] leading-[0.98] tracking-[-0.035em] lg:col-span-8">
              {clients.titleLine1}
              <br />
              <span className="text-[#ff915d]">{clients.titleLine2}</span>
            </h1>
            <p className="max-w-md text-base leading-relaxed text-white/80 lg:col-span-4">
              {clients.intro}
            </p>
          </div>
        </div>

        <div className="mx-auto grid max-w-[1440px] grid-cols-2 border-t border-white/10 md:grid-cols-4">
          {clients.facts.map((fact) => (
            <div
              key={fact.label}
              className="border-b border-r border-white/10 px-5 py-6 last:border-r-0 md:px-8 md:py-8"
            >
              <p className="text-[13px] uppercase tracking-[0.08em] text-white/80">{fact.label}</p>
              <p className="mt-2 font-serif text-xl md:text-2xl">{fact.value}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Transformations */}
      <section className="mx-auto max-w-[1440px] px-5 py-16 md:px-8 md:py-24 lg:px-10">
        <div className="flex flex-col gap-4 border-b border-white/10 pb-8 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-white/80">
              {clients.workEyebrow}
            </p>
            <h2 className="mt-4 font-serif text-3xl leading-tight tracking-tight md:text-5xl">
              {clients.workHeading}
            </h2>
          </div>
          <p className="max-w-xs text-sm leading-relaxed text-white/80">
            {clients.workNote}
          </p>
        </div>

        {stories.length > 0 && <>
          <div className="mt-8 grid items-start gap-6 md:grid-cols-2 xl:grid-cols-3">
            {stories.map((story, index) => (
              <figure key={story.id} className="overflow-hidden rounded-2xl border border-white/10 bg-[#121212]">
                {story.images.length > 0 && <button className="group relative grid w-full grid-flow-col auto-cols-fr gap-1 bg-black p-2 focus-visible:outline-offset-[-4px]"
                  aria-label={`View photos for ${story.name}, story ${index + 1}`} onClick={() => setSelected(story.id)}>
                  {story.images.map((url, n) => (
                    <SmartImage key={n} src={url} alt={`${story.name} progress photo ${n + 1}`}
                      eager={index < 2} className="h-full max-h-[360px] w-full rounded-lg bg-[#191919] object-contain" />
                  ))}
                  <span className="absolute bottom-3 right-3 rounded-full bg-black/75 p-2 group-hover:text-orange-300"><Maximize2 size={16}/></span>
                </button>}
                <figcaption className="flex items-center justify-between px-6 pt-5">
                  <span className="font-serif text-2xl">{story.name}</span><Quote size={21} className="text-orange-300"/>
                </figcaption>
                <blockquote className="px-6 pb-7 pt-3 text-base leading-7 text-white/80">{story.quote}</blockquote>
              </figure>
            ))}
          </div>
          <dialog ref={dialog} aria-label="Client photos" onCancel={() => setSelected(null)}
            className="fixed inset-0 m-auto max-h-[94dvh] w-[min(94vw,960px)] rounded-2xl border border-white/15 bg-[#111] p-4 text-white backdrop:bg-black/90">
            {current && <>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-serif text-3xl">{current.name}</h2>
                <button className="rounded-full bg-white/10 p-3" aria-label="Close photos" onClick={() => setSelected(null)}><X size={20}/></button>
              </div>
              <div className={current.images.length === 2 ? "grid gap-2 sm:grid-cols-2" : "grid"}>
                {current.images.map((url, n) => <SmartImage key={n} eager src={url}
                  alt={`${current.name} progress photo ${n + 1}`} className="max-h-[65dvh] w-full object-contain" />)}
              </div>
              <blockquote className="mx-auto max-w-2xl py-4 leading-7 text-white/85">{current.quote}</blockquote>
            </>}
          </dialog>
        </>}

        {clients.transformations.length > 0 && (
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          {clients.transformations.map((item) => (
            <article key={item.name} className="border border-white/10 bg-[#0b0b0b]">
              <div className="grid grid-cols-2 gap-px bg-white/10">
                <figure className="relative aspect-[4/5] overflow-hidden bg-[#111111]">
                  <SmartImage
                    src={item.before}
                    alt={`${item.name} before`}
                    className="h-full w-full object-contain"
                  />
                  <figcaption className="absolute left-3 top-3 border border-white/25 bg-[#080808]/60 px-2.5 py-1 text-[13px] font-semibold uppercase tracking-[0.08em] text-white/70 backdrop-blur-sm">{copy.before} </figcaption>
                </figure>
                <figure className="relative aspect-[4/5] overflow-hidden bg-[#111111]">
                  <SmartImage
                    src={item.after}
                    alt={`${item.name} after`}
                    className="h-full w-full object-contain"
                  />
                  <figcaption className="absolute right-3 top-3 bg-white px-2.5 py-1 text-[13px] font-bold uppercase tracking-[0.08em] text-[#080808]">{copy.after} </figcaption>
                </figure>
              </div>
              <div className="flex flex-col gap-3 p-5 md:flex-row md:items-start md:justify-between md:p-6">
                <div>
                  <h3 className="font-serif text-2xl">{item.name}</h3>
                  <p className="mt-1 text-[13px] uppercase tracking-[0.08em] text-white/80">
                    {item.phase}
                  </p>
                </div>
                <p className="max-w-xs text-sm leading-relaxed text-white/80">{item.note}</p>
              </div>
            </article>
          ))}
        </div>
        )}
      </section>

      {content.testimonials.length > 0 && (<>
      {/* Testimonials */}
      <section className="border-y border-white/10 bg-[#0b0b0b]">
        <div className="mx-auto max-w-[1440px] px-5 py-16 md:px-8 md:py-24 lg:px-10">
          <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-white/80">
            {clients.testimonialsEyebrow}
          </p>
          <h2 className="mt-4 max-w-2xl font-serif text-3xl leading-tight tracking-tight md:text-5xl">
            {clients.testimonialsHeading}
          </h2>

          <div className="mt-8 grid gap-px overflow-hidden border border-white/10 bg-white/10 md:grid-cols-3">
            {content.testimonials.map((testimonial, index) => (
              <figure key={testimonial.id} className="flex flex-col bg-[#080808] p-6 md:p-8">
                <div className="flex items-center justify-between">
                  <Quote className="h-6 w-6 text-white/80" aria-hidden="true" />
                  <span className="font-mono text-[13px] text-white/80">{copy.text0}{index + 1}</span>
                </div>
                <blockquote className="mt-6 flex-1 font-serif text-lg leading-relaxed text-white/85">{copy.ldquo}{testimonial.quote}{copy.rdquo} </blockquote>
                <figcaption className="mt-8 border-t border-white/10 pt-5">
                  <p className="text-sm text-white">{testimonial.name}</p>
                  <p className="mt-1 text-[13px] uppercase tracking-[0.08em] text-white/80">
                    {testimonial.role}
                  </p>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      </>)}

      {/* Principles */}
      <section className="mx-auto max-w-[1440px] px-5 py-16 md:px-8 md:py-24 lg:px-10">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-white/80">
              {clients.principlesEyebrow}
            </p>
            <h2 className="mt-4 font-serif text-3xl leading-tight tracking-tight md:text-5xl">
              {clients.principlesHeading}
            </h2>
            <button
              onClick={() => go('training')}
              className="group mt-7 inline-flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.08em] text-white/80 transition-colors hover:text-white"
            >
              {clients.principlesCta}
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
            </button>
          </div>

          <div className="grid gap-px overflow-hidden border border-white/10 bg-white/10 sm:grid-cols-3 lg:col-span-8">
            {clients.principles.map((principle) => (
              <div key={principle.index} className="bg-[#080808] p-6 md:p-8">
                <span className="font-mono text-[13px] tracking-[0.08em] text-white/80">
                  {principle.index}
                </span>
                <h3 className="mt-10 font-serif text-xl leading-snug md:mt-14 md:text-2xl">
                  {principle.title}
                </h3>
                <p className="mt-3 text-base leading-relaxed text-white/80">{principle.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-white/10 bg-[#0b0b0b]">
        <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-8 px-5 py-16 md:flex-row md:items-center md:px-8 md:py-20 lg:px-10">
          <div>
            <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-white/80">
              {clients.closingEyebrow}
            </p>
            <h2 className="mt-4 max-w-2xl font-serif text-3xl leading-tight tracking-tight md:text-5xl">
              {clients.closingHeading}
            </h2>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              onClick={() => go('training')}
              className="inline-flex items-center justify-center gap-3 bg-white px-7 py-4 text-[13px] font-bold uppercase tracking-[0.08em] text-[#080808] transition-colors hover:bg-[#d4d4d4]"
            >
              {clients.closingPrimary}
              <ArrowUpRight className="h-4 w-4" />
            </button>
            <button
              onClick={() => go('cookbooks')}
              className="inline-flex items-center justify-center gap-3 border border-white/25 px-7 py-4 text-[13px] font-bold uppercase tracking-[0.08em] text-white transition-colors hover:border-white hover:bg-white/[0.04]"
            >
              {clients.closingSecondary}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
