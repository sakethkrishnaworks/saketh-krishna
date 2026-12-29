'use client';

import { useState } from 'react';
import { ArrowRight, Check, Instagram } from 'lucide-react';
import { ActiveTab } from '../types';
import { useSiteContent } from './SiteContentProvider';
import BrandMark from './BrandMark';

interface FooterProps {
  onNavigate: (tab: ActiveTab) => void;
  onSubscribe?: (email: string) => Promise<boolean>;
}

export default function Footer({ onNavigate, onSubscribe }: FooterProps) {
  const { content } = useSiteContent();
  const copy = content.pages.Footer;
  const EXPLORE_LINKS: Array<{ label: string; tab: ActiveTab }> = [
    { label: copy.home, tab: 'home' },
    { label: copy.cookbooks, tab: 'cookbooks' },
    { label: copy.consultation, tab: 'training' },
    { label: copy.ourCoaches, tab: 'about' },
    { label: copy.testimonials, tab: 'testimonials' },
    { label: copy.calculator, tab: 'calculator' },
  ];
  const PROGRAM_LINKS: Array<{ label: string; tab: ActiveTab }> = [
    { label: copy.trainingPrograms, tab: 'training' },
    { label: copy.text11Coaching, tab: 'training' },
    { label: copy.consultations, tab: 'training' },
    { label: copy.freeResources, tab: 'resources' },
    { label: copy.services, tab: 'services' },
    { label: copy.myDashboard, tab: 'dashboard' },
    { label: copy.myLibrary, tab: 'library' },
    { label: 'Billing history', tab: 'billing' },
    { label: 'Help & support', tab: 'support' },
  ];
  const [email, setEmail] = useState('');
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [subscribed, setSubscribed] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const value = email.trim();
    if (!value || !onSubscribe || isSubscribing) return;
    setIsSubscribing(true);
    try {
      if (await onSubscribe(value)) {
        setSubscribed(true);
        setEmail('');
        window.setTimeout(() => setSubscribed(false), 4000);
      }
    } finally { setIsSubscribing(false); }
  };

  const go = (tab: ActiveTab) => {
    onNavigate(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="border-t border-white/10 bg-[#080808]">
      <div className="mx-auto max-w-[1440px] px-5 pb-8 pt-16 md:px-8 md:pt-20 lg:px-10">
        <div className="grid gap-12 border-b border-white/10 pb-14 lg:grid-cols-12 lg:gap-8">
          {/* Brand + newsletter */}
          <div className="lg:col-span-5 lg:pr-12">
            <button onClick={() => go('home')} className="group flex items-center gap-4 text-left">
              <BrandMark
                size={56}
                alt=""
                className="transition-transform duration-300 group-hover:scale-105"
              />
              <span className="min-w-0">
                <span className="block font-serif text-2xl tracking-tight text-white md:text-3xl">
                  {content.global.brandName}
                </span>
                <span className="mt-2 block text-[9px] uppercase tracking-[0.32em] text-white/55">
                  {content.global.brandRole}
                </span>
              </span>
            </button>

            <p className="mt-6 max-w-sm text-sm leading-relaxed text-white/55">
              {content.global.footerDescription}
            </p>

            <form onSubmit={handleSubmit} className="mt-8 max-w-sm">
              <label
                htmlFor="footer-email"
                className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/55"
              >{copy.sundayNewsletter} </label>
              <div className="mt-3 flex border-b border-white/25 pb-2 focus-within:border-white">
                <input
                  id="footer-email"
                  type="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@email.com"
                  className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-white/30 focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Subscribe"
                  disabled={isSubscribing || !onSubscribe}
                  className="flex h-8 w-8 items-center justify-center text-white transition-opacity hover:opacity-70"
                >
                  {subscribed ? <Check className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
                </button>
              </div>
              <p className="mt-2 min-h-4 text-[10px] text-white/55">
                {subscribed ? 'You are on the list. Welcome in.' : 'One email a week. No noise.'}
              </p>
            </form>
          </div>

          {/* Link columns */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7">
            <div>
              <h3 className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/55">{copy.explore} </h3>
              <ul className="mt-5 space-y-3">
                {EXPLORE_LINKS.map((link) => (
                  <li key={link.label}>
                    <button
                      onClick={() => go(link.tab)}
                      className="text-sm text-white/65 transition-colors hover:text-white"
                    >
                      {link.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/55">{copy.programs} </h3>
              <ul className="mt-5 space-y-3">
                {PROGRAM_LINKS.map((link) => (
                  <li key={link.label}>
                    <button
                      onClick={() => go(link.tab)}
                      className="text-sm text-white/65 transition-colors hover:text-white"
                    >
                      {link.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <h3 className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/55">{copy.connect} </h3>
              <ul className="mt-5 space-y-3">
                <li>
                  <a
                    href={content.contact.instagram}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 text-sm text-white/65 transition-colors hover:text-white"
                  >
                    <Instagram className="h-3.5 w-3.5" />{copy.instagram} </a>
                </li>
                {content.contact.tiktok && content.contact.tiktok !== 'https://tiktok.com' && <li>
                  <a
                    href={content.contact.tiktok}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm text-white/65 transition-colors hover:text-white"
                  >{copy.tiktok} </a>
                </li>}
                {content.contact.youtube && content.contact.youtube !== 'https://youtube.com' && <li>
                  <a
                    href={content.contact.youtube}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm text-white/65 transition-colors hover:text-white"
                  >{copy.youtube} </a>
                </li>}
                <li>
                  <a
                    href={`mailto:${content.contact.email}`}
                    className="break-all text-sm text-white/65 transition-colors hover:text-white"
                  >
                    {content.contact.email}
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="flex flex-col flex-wrap gap-3 pt-6 pr-16 md:pr-20 text-[10px] uppercase tracking-[0.18em] text-white/55 sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {new Date().getFullYear()} {content.global.brandName}{copy.allRightsReserved}</p>
          <p className="font-serif text-xs normal-case tracking-normal text-white/55">
            {content.global.footerSignature}
          </p>
          <p className="text-xs font-semibold normal-case tracking-normal text-white/70">
            Crafted By{' '}
            <a href="https://aptenox.com/" target="_blank" rel="noopener noreferrer"
              className="text-orange-200 underline-offset-4 hover:underline focus-visible:underline">
              Aptenox Technology
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
