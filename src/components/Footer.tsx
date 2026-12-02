'use client';

import { useState } from 'react';
import { ArrowRight, Check, Instagram } from 'lucide-react';
import { ActiveTab } from '../types';
import { CONTACT } from '../data';

interface FooterProps {
  onNavigate: (tab: ActiveTab) => void;
  onSubscribe?: (email: string) => void;
}

const EXPLORE_LINKS: Array<{ label: string; tab: ActiveTab }> = [
  { label: 'Home', tab: 'home' },
  { label: 'Cookbooks', tab: 'cookbooks' },
  { label: 'Training', tab: 'training' },
  { label: 'About', tab: 'about' },
  { label: 'Clients', tab: 'clients' },
];

const PROGRAM_LINKS: Array<{ label: string; tab: ActiveTab }> = [
  { label: 'Training Programs', tab: 'training' },
  { label: '1:1 Coaching', tab: 'coaching' },
  { label: 'Consultations', tab: 'coaching' },
  { label: 'Free Resources', tab: 'resources' },
  { label: 'Services', tab: 'services' },
  { label: 'My Library', tab: 'library' },
];

export default function Footer({ onNavigate, onSubscribe }: FooterProps) {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const value = email.trim();
    if (!value) return;
    onSubscribe?.(value);
    setSubscribed(true);
    setEmail('');
    window.setTimeout(() => setSubscribed(false), 4000);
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
            <button onClick={() => go('home')} className="group text-left">
              <span className="font-serif text-2xl tracking-tight text-white md:text-3xl">
                Saketh Krishna
              </span>
              <span className="mt-2 block text-[9px] uppercase tracking-[0.32em] text-white/40">
                Chef &middot; Nutrition Coach
              </span>
            </button>

            <p className="mt-6 max-w-sm text-sm leading-relaxed text-white/55">
              High-protein recipes, chef-level technique, and honest coaching for people
              who want to look and feel their best without giving up real food.
            </p>

            <form onSubmit={handleSubmit} className="mt-8 max-w-sm">
              <label
                htmlFor="footer-email"
                className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/45"
              >
                Sunday newsletter
              </label>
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
                  className="flex h-8 w-8 items-center justify-center text-white transition-opacity hover:opacity-70"
                >
                  {subscribed ? <Check className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
                </button>
              </div>
              <p className="mt-2 min-h-4 text-[10px] text-white/40">
                {subscribed ? 'You are on the list. Welcome in.' : 'One email a week. No noise.'}
              </p>
            </form>
          </div>

          {/* Link columns */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7">
            <div>
              <h3 className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/40">
                Explore
              </h3>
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
              <h3 className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/40">
                Programs
              </h3>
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
              <h3 className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/40">
                Connect
              </h3>
              <ul className="mt-5 space-y-3">
                <li>
                  <a
                    href={CONTACT.instagram}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 text-sm text-white/65 transition-colors hover:text-white"
                  >
                    <Instagram className="h-3.5 w-3.5" />
                    Instagram
                  </a>
                </li>
                <li>
                  <a
                    href="https://tiktok.com"
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm text-white/65 transition-colors hover:text-white"
                  >
                    TikTok
                  </a>
                </li>
                <li>
                  <a
                    href="https://youtube.com"
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm text-white/65 transition-colors hover:text-white"
                  >
                    YouTube
                  </a>
                </li>
                <li>
                  <a
                    href={`mailto:${CONTACT.email}`}
                    className="break-all text-sm text-white/65 transition-colors hover:text-white"
                  >
                    {CONTACT.email}
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 pt-6 text-[10px] uppercase tracking-[0.18em] text-white/35 sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {new Date().getFullYear()} Saketh Krishna. All rights reserved.</p>
          <p className="font-serif text-xs normal-case tracking-normal text-white/40">
            Cooked with intention.
          </p>
        </div>
      </div>
    </footer>
  );
}
