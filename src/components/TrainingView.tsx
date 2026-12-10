'use client';

import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, Sparkles } from 'lucide-react';
import { ASSET_IMAGES } from '../data';
import { ActiveTab, TrainingPackage } from '../types';
import { TRAINING_PACKAGES, normalizeTrainingPackage } from '../lib/training';
import { supabase } from '../lib/supabase';
import { useSiteContent } from './SiteContentProvider';
import SmartImage from './SmartImage';
import TrainingBookingDialog from './TrainingBookingDialog';

interface TrainingViewProps {
  onNavigate: (tab: ActiveTab) => void;
  userName?: string;
  isDemo: boolean;
}

const PACKAGE_IMAGES: Record<string, string> = {
  foundation: '/images/coaching/athlete-portrait.jpg',
  performance: '/images/coaching/competition.jpg',
  elite: '/images/coaching/stage-pose.jpg',
};

function scrollToId(id: string) {
  window.setTimeout(() => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 40);
}

export default function TrainingView({ onNavigate, userName, isDemo }: TrainingViewProps) {
  const { content } = useSiteContent();
  const [packages, setPackages] = useState<TrainingPackage[]>(TRAINING_PACKAGES);
  const [bookingPackage, setBookingPackage] = useState<TrainingPackage | null>(null);

  const loadPackages = useCallback(async () => {
    if (isDemo) {
      setPackages(TRAINING_PACKAGES);
      return;
    }
    try {
      const { data, error: packageError } = await supabase
        .from('training_packages')
        .select('*')
        .order('sort_order', { ascending: true });
      if (!packageError && data?.length) {
        setPackages(data.map(normalizeTrainingPackage));
      } else {
        setPackages(TRAINING_PACKAGES);
      }
    } catch (err) {
      console.error('Training packages failed to load:', err);
      setPackages(TRAINING_PACKAGES);
    }
  }, [isDemo]);

  useEffect(() => {
    void loadPackages();
  }, [loadPackages]);

  const handleSelectPackage = (pkg: TrainingPackage) => {
    setBookingPackage(pkg);
  };

  const closeBooking = () => setBookingPackage(null);

  const changePackage = () => {
    setBookingPackage(null);
    scrollToId('training-packages');
  };

  const navigateFromBooking = (tab: ActiveTab) => {
    setBookingPackage(null);
    onNavigate(tab);
  };

  return (
    <div className="bg-[#080808] text-white">
      {/* ---------------------------------------------------------------- Hero */}
      <section className="border-b border-white/10">
        <div className="mx-auto grid max-w-[1440px] lg:grid-cols-12">
          <div className="flex flex-col justify-center px-5 pb-14 pt-28 md:px-8 md:pt-36 lg:col-span-7 lg:px-10 lg:pb-20 lg:pt-40">
            <div className="flex items-center gap-3">
              <span className="h-px w-8 bg-white/40" />
              <p className="text-[9px] font-semibold uppercase tracking-[0.34em] text-white/50">
                {content.training.eyebrow}
              </p>
            </div>

            <h1 className="mt-7 max-w-4xl font-serif text-[clamp(2.9rem,6.6vw,5.9rem)] leading-[0.95] tracking-[-0.035em]">
              {content.training.heading}
            </h1>

            <p className="mt-7 max-w-xl text-sm leading-relaxed text-white/60 md:text-base">
              {content.training.intro}
            </p>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <button
                onClick={() => scrollToId('training-packages')}
                className="group inline-flex items-center justify-center gap-3 bg-white px-7 py-4 text-[10px] font-bold uppercase tracking-[0.18em] text-[#080808] transition-colors hover:bg-[#d4d4d4]"
              >
                Choose a package
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </button>
              <button
                onClick={() => scrollToId('training-deposit-policy')}
                className="group inline-flex items-center justify-center gap-3 border border-white/25 px-7 py-4 text-[10px] font-bold uppercase tracking-[0.18em] text-white transition-colors hover:border-white hover:bg-white/[0.04]"
              >
                How the fee works
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </button>
            </div>

            <dl className="mt-12 grid max-w-2xl grid-cols-3 gap-4 border-t border-white/10 pt-6 md:mt-16">
              <div>
                <dt className="text-[9px] uppercase tracking-[0.22em] text-white/40">Format</dt>
                <dd className="mt-1 font-serif text-base md:text-2xl">1:1 private</dd>
              </div>
              <div>
                <dt className="text-[9px] uppercase tracking-[0.22em] text-white/40">Booking window</dt>
                <dd className="mt-1 font-serif text-base md:text-2xl">6 months</dd>
              </div>
              <div>
                <dt className="text-[9px] uppercase tracking-[0.22em] text-white/40">Consultation fee</dt>
                <dd className="mt-1 font-serif text-base md:text-2xl">₹299 membership credit</dd>
              </div>
            </dl>
          </div>

          <div className="relative min-h-[400px] border-t border-white/10 sm:min-h-[520px] lg:col-span-5 lg:min-h-0 lg:border-l lg:border-t-0">
            <SmartImage
              src={content.global.coachingImage}
              alt="Training session"
              eager
              className="h-auto max-h-[900px] w-full object-contain px-5 pb-44 pt-28"
            />
            <div className="absolute inset-x-0 top-20 flex items-center justify-between p-5 md:top-24 md:p-7">
              <span className="border border-white/25 bg-[#080808]/50 px-3 py-1.5 text-[8px] font-semibold uppercase tracking-[0.26em] text-white/80 backdrop-blur-sm">
                The Training Standard
              </span>
              <span className="border border-white/20 bg-[#080808]/45 px-2 py-1 font-mono text-[9px] tracking-[0.18em] text-white/70 backdrop-blur-sm">
                FK / TR
              </span>
            </div>
            <div className="absolute inset-x-0 bottom-0 p-5 md:p-7">
              <div className="border border-white/15 bg-[#080808]/75 p-4 backdrop-blur-md md:p-5">
                <p className="font-serif text-lg leading-snug md:text-xl">
                  &ldquo;The plan changes as you change. The standard does not.&rdquo;
                </p>
                <p className="mt-2 text-[9px] uppercase tracking-[0.24em] text-white/45">
                  Fit Kaizen &middot; Coaching team
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- Packages */}
      <section id="training-packages" className="scroll-mt-24">
        <div className="mx-auto max-w-[1440px] px-5 py-16 md:px-8 md:py-24 lg:px-10">
          <div className="flex flex-col gap-6 border-b border-white/10 pb-8 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.3em] text-white/40">
                {content.training.packagesEyebrow}
              </p>
              <h2 className="mt-4 max-w-2xl font-serif text-3xl leading-tight tracking-tight md:text-5xl">
                {content.training.packagesHeading}
              </h2>
            </div>
            <p className="max-w-xs text-[11px] leading-relaxed text-white/40">
              {content.training.packagesBody}
            </p>
          </div>

          <div className="mt-8 grid gap-4 lg:grid-cols-3">
            {packages.map((pkg, index) => {
              return (
                <article
                  key={pkg.id}
                  className={`group flex flex-col overflow-hidden border transition-colors ${
                    pkg.popular
                      ? 'border-white/25 bg-[#0b0b0b]'
                      : 'border-white/10 bg-[#0b0b0b]'
                  }`}
                >
                  <div className="relative aspect-[16/10] overflow-hidden bg-[#111111]">
                    <SmartImage
                      src={pkg.image ?? PACKAGE_IMAGES[pkg.id] ?? ASSET_IMAGES.athleticHero}
                      alt={`${pkg.title} training`}
                      className="h-full w-full object-contain"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#080808]/75 via-transparent to-transparent" />
                    <span className="absolute bottom-4 left-4 font-mono text-[9px] tracking-[0.2em] text-white/70">
                      0{index + 1}
                    </span>
                    {pkg.badge && (
                      <span
                        className={`absolute right-4 top-4 px-2.5 py-1 text-[8px] font-bold uppercase tracking-[0.16em] ${
                          pkg.popular
                            ? 'bg-white text-[#080808]'
                            : 'border border-white/30 bg-[#080808]/60 text-white backdrop-blur-sm'
                        }`}
                      >
                        {pkg.badge}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col p-5 md:p-6">
                    <p className="text-[8px] font-semibold uppercase tracking-[0.22em] text-white/40">
                      {pkg.tagline}
                    </p>
                    <h3 className="mt-2 font-serif text-2xl leading-tight md:text-3xl">{pkg.title}</h3>
                    <p className="mt-3 text-[12px] leading-relaxed text-white/50">{pkg.description}</p>

                    <dl className="mt-5 grid grid-cols-3 gap-px bg-white/10 text-center">
                      <div className="bg-[#0b0b0b] px-1 py-3">
                        <dt className="text-[8px] uppercase tracking-[0.14em] text-white/35">Length</dt>
                        <dd className="mt-1 text-[10px] text-white/80">{pkg.duration}</dd>
                      </div>
                      <div className="bg-[#0b0b0b] px-1 py-3">
                        <dt className="text-[8px] uppercase tracking-[0.14em] text-white/35">Sessions</dt>
                        <dd className="mt-1 text-[10px] text-white/80">{pkg.sessions.replace(' / ', '/')}</dd>
                      </div>
                      <div className="bg-[#0b0b0b] px-1 py-3">
                        <dt className="text-[8px] uppercase tracking-[0.14em] text-white/35">Format</dt>
                        <dd className="mt-1 text-[10px] text-white/80">1:1</dd>
                      </div>
                    </dl>

                    <ul className="mt-5 space-y-2">
                      {pkg.features.map((feature) => (
                        <li key={feature} className="flex items-start gap-2 text-[11px] leading-relaxed text-white/60">
                          <Check className="mt-0.5 h-3 w-3 flex-none text-white/70" />
                          {feature}
                        </li>
                      ))}
                    </ul>

                    <div className="mt-auto pt-7">
                      <p className="text-[9px] uppercase tracking-[0.16em] text-white/35">
                        {pkg.format}
                      </p>
                      <button
                        onClick={() => handleSelectPackage(pkg)}
                        className="mt-3 flex w-full items-center justify-center gap-2 border border-white/25 px-5 py-3.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:border-white hover:bg-white hover:text-[#080808]"
                      >
                        Select this package
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------- How it works */}
      <section className="border-y border-white/10 bg-[#0b0b0b]">
        <div className="mx-auto grid max-w-[1440px] gap-px bg-white/10 px-5 md:grid-cols-2 md:px-8 lg:grid-cols-4 lg:px-10">
          {[
            ['01', 'Pick a package', 'Choose the level of support that matches where you are right now.'],
            ['02', 'Book a consultation', 'Pick a published slot in an open month and tell us how to reach you.'],
            ['03', 'Confirm your consultation', 'The ₹299 fee is redeemable against your first coaching membership.'],
            ['04', 'Train', 'Your program is built after the call — training, food, and a schedule that holds.'],
          ].map(([index, title, body]) => (
            <div key={index} className="bg-[#080808] px-0 py-7 md:px-7 md:py-9 first:md:pl-0 last:md:pr-0">
              <span className="font-mono text-[9px] tracking-[0.2em] text-white/35">{index}</span>
              <h3 className="mt-5 font-serif text-xl leading-snug md:mt-8 md:text-2xl">{title}</h3>
              <p className="mt-2 text-[11px] leading-relaxed text-white/45">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------- Deposit */}
      <section id="training-deposit-policy" className="scroll-mt-24 border-y border-white/10 bg-[#0b0b0b]">
        <div className="mx-auto grid max-w-[1440px] gap-10 px-5 py-16 md:px-8 md:py-24 lg:grid-cols-12 lg:px-10">
          <div className="lg:col-span-5">
            <p className="text-[9px] font-semibold uppercase tracking-[0.3em] text-white/40">
              {content.training.depositTitle}
            </p>
            <h2 className="mt-4 max-w-md font-serif text-3xl leading-tight tracking-tight md:text-5xl">
              One call. A clear starting point.
            </h2>
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-white/50">
              {content.training.depositNote}
            </p>
          </div>

          <div className="grid gap-px overflow-hidden border border-white/10 bg-white/10 sm:grid-cols-3 lg:col-span-7">
            {[
              ['Attend', 'Membership credit', 'Apply the ₹299 fee to your first coaching membership through your coach.'],
              ['Cancel', 'Non-refundable', 'Cancelling releases the slot but the fee is not returned.'],
              ['No-show', 'Non-refundable', 'A missed call is treated the same as a cancellation.'],
            ].map(([title, status, body], index) => (
              <div key={title} className="bg-[#080808] p-6 md:p-7">
                <span className="font-mono text-[9px] tracking-[0.2em] text-white/30">0{index + 1}</span>
                <h3 className="mt-6 font-serif text-2xl">{title}</h3>
                <p className={`mt-1 text-[9px] font-semibold uppercase tracking-[0.16em] ${
                  status === 'Membership credit' ? 'text-white' : 'text-white/45'
                }`}>
                  {status}
                </p>
                <p className="mt-3 text-[11px] leading-relaxed text-white/45">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ Final CTA */}
      <section className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-8 px-5 py-16 md:flex-row md:items-center md:px-8 md:py-20 lg:px-10">
        <div>
          <p className="text-[9px] font-semibold uppercase tracking-[0.3em] text-white/40">
            Ready when you are
          </p>
          <h2 className="mt-4 max-w-2xl font-serif text-3xl leading-tight tracking-tight md:text-5xl">
            One consultation is enough to know if this fits.
          </h2>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            onClick={() => scrollToId('training-packages')}
            className="inline-flex items-center justify-center gap-3 bg-white px-7 py-4 text-[10px] font-bold uppercase tracking-[0.18em] text-[#080808] transition-colors hover:bg-[#d4d4d4]"
          >
            Choose a package
            <ArrowUpRight className="h-4 w-4" />
          </button>
          <button
            onClick={() => onNavigate('clients')}
            className="inline-flex items-center justify-center gap-3 border border-white/25 px-7 py-4 text-[10px] font-bold uppercase tracking-[0.18em] text-white transition-colors hover:border-white hover:bg-white/[0.04]"
          >
            See client results
            <Sparkles className="h-4 w-4" />
          </button>
        </div>
      </section>

      {bookingPackage && (
        <TrainingBookingDialog
          key={bookingPackage.id}
          trainingPackage={bookingPackage}
          userName={userName}
          isDemo={isDemo}
          onClose={closeBooking}
          onChangePackage={changePackage}
          onNavigate={navigateFromBooking}
        />
      )}
    </div>
  );
}
