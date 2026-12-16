'use client';

import { useSiteContent } from './SiteContentProvider';
import React, { useState } from 'react';
import { Check, Mail, Plus } from 'lucide-react';
import { Cookbook, PurchasableProduct } from '../types';
import { cookbookToProduct } from '../lib/products';
import CookbookCard, { cookbookRow } from './CookbookCard';
import { LoadingLabel, Skeleton, SkeletonText } from './Skeleton';

interface CookbooksViewProps {
  cookbooks: Cookbook[];
  onAddToCart: (product: PurchasableProduct) => void;
  onSubscribe: (email: string) => Promise<boolean>;
  isSignedIn: boolean;
  onLogin: () => void;
  isLoading?: boolean;
}

export default function CookbooksView({
  cookbooks,
  onAddToCart,
  onSubscribe,
  isSignedIn,
  onLogin,
  isLoading,
}: CookbooksViewProps) {
  const { content: site } = useSiteContent();
  const copy = site.pages.Cookbooks;
  const CATEGORIES = [
    { id: 'all', label: copy.allEditions },
    { id: 'high-protein', label: copy.highProtein },
    { id: 'vegetarian', label: copy.vegetarian },
    { id: 'air-fryer', label: copy.airFryer },
    { id: 'bundle', label: copy.bundles },
  ];
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [subscribedEmail, setSubscribedEmail] = useState<string>('');
  const [isSubscribed, setIsSubscribed] = useState<boolean>(false);
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [addedItem, setAddedItem] = useState<string | null>(null);
  const [authPrompt, setAuthPrompt] = useState<string>('');

  const filteredCookbooks =
    selectedCategory === 'all'
      ? cookbookRow(cookbooks)
      : cookbookRow(cookbooks).filter(({ book }) => book.category === selectedCategory);

  const handleSubscribe = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!subscribedEmail.trim() || isSubscribing) return;
    setIsSubscribing(true);
    try {
      if (await onSubscribe(subscribedEmail.trim())) {
        setIsSubscribed(true);
        setSubscribedEmail('');
        window.setTimeout(() => setIsSubscribed(false), 4000);
      }
    } finally { setIsSubscribing(false); }
  };

  const triggerAddToCart = (book: Cookbook) => {
    if (!isSignedIn) {
      setAuthPrompt('Sign in to add this cookbook to your library.');
      onLogin();
      return;
    }

    setAuthPrompt('');
    onAddToCart(cookbookToProduct(book));
    setAddedItem(book.id);
    window.setTimeout(() => setAddedItem(null), 1800);
  };

  return (
    <div className="bg-[#080808] text-white">
      {/* Page header */}
      <section className="border-b border-white/10">
        <div className="mx-auto max-w-[1440px] px-5 pb-12 pt-28 md:px-8 md:pb-16 md:pt-36 lg:px-10">
          <div className="flex items-center gap-3">
            <span className="h-px w-8 bg-white/40" />
            <p className="text-[9px] font-semibold uppercase tracking-[0.34em] text-white/50">{copy.theLibrary} </p>
          </div>
          <div className="mt-7 grid gap-6 lg:grid-cols-12 lg:items-end">
            <h1 className="font-serif text-[clamp(2.8rem,7vw,6rem)] leading-[0.95] tracking-[-0.035em] lg:col-span-8">{copy.cookbooks} </h1>
            <p className="max-w-md text-sm leading-relaxed text-white/55 lg:col-span-4">{copy.digitalEditionsDeliveredInstantlyChef} </p>
          </div>
        </div>
      </section>

      {/* Catalogue */}
      <section className="mx-auto max-w-[1440px] px-5 py-10 md:px-8 md:py-14 lg:px-10">
        <div className="flex flex-col gap-5 border-b border-white/10 pb-6 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {CATEGORIES.map((category) => (
              <button
                key={category.id}
                aria-pressed={selectedCategory === category.id}
                onClick={() => setSelectedCategory(category.id)}
                className={`border-b pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] transition-colors ${
                  selectedCategory === category.id
                    ? 'border-white text-white'
                    : 'border-transparent text-white/40 hover:text-white/80'
                }`}
              >
                {category.label}
              </button>
            ))}
          </div>
          <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-white/35">
            {filteredCookbooks.length} {filteredCookbooks.length === 1 ? 'edition' : 'editions'}
          </p>
        </div>

        {authPrompt && (
          <div className="mt-6 border border-white/20 bg-white/[0.04] px-4 py-3 text-[11px] text-white/75">
            {authPrompt}
          </div>
        )}

        <div
          className="mt-8 grid gap-5 sm:grid-cols-2 md:grid-cols-3"
          aria-busy={isLoading}
        >
          {isLoading
            ? (
              <>
                <LoadingLabel label={copy.loadingTheCookbookCatalogue} />
                {Array.from({ length: 3 }).map((_, index) => (
                  <div key={`skeleton-${index}`} className="cookbook-stage" aria-hidden="true">
                    <div className="cookbook-card cookbook-card-skeleton h-full bg-black p-4">
                      <Skeleton className="aspect-[4/5] w-full" />
                      <Skeleton className="mt-5 h-3 w-2/3" />
                      <SkeletonText lines={2} className="mt-4" lineClassName="h-2.5" />
                      <Skeleton className="mt-5 h-9 w-full" />
                    </div>
                  </div>
                ))}
              </>
            )
            : filteredCookbooks.map(({ book, preview }) => (
                <CookbookCard key={book.id} book={book} added={addedItem === book.id} onAdd={preview ? undefined : () => triggerAddToCart(book)} />
              ))}
        </div>

        {!isLoading && filteredCookbooks.length === 0 && (
          <div className="mt-8 border border-white/10 px-6 py-16 text-center">
            <p className="font-serif text-2xl text-white/70">{copy.nothingInThisCategoryYet}</p>
            <p className="mt-2 text-xs text-white/40">{copy.tryAnotherFilterOrView}</p>
            <button
              onClick={() => setSelectedCategory('all')}
              className="mt-6 border border-white/25 px-5 py-3 text-[9px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:border-white hover:bg-white hover:text-[#080808]"
            >{copy.viewAllEditions} </button>
          </div>
        )}
      </section>

      {/* Included strip */}
      <section className="border-y border-white/10 bg-black">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 divide-y divide-white/10 px-5 md:grid-cols-3 md:divide-x md:divide-y-0 md:px-8 lg:px-10">
          {[
            [copy.instantAccess, copy.yourDownloadLinkAppearsIn],
            [copy.lifetimeUpdates, copy.everyFutureRevisionOfYour],
            [copy.cookWithConfidence, copy.macrosSubstitutionsAndStorageGuidance],
          ].map(([title, body]) => (
            <div key={title} className="px-0 py-6 md:px-8 md:py-8 first:md:pl-0 last:md:pr-0">
              <h3 className="text-[9px] font-semibold uppercase tracking-[0.2em] text-white/70">{title}</h3>
              <p className="mt-2 text-[11px] leading-relaxed text-white/45">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Newsletter */}
      <section className="mx-auto max-w-[1440px] px-5 py-16 md:px-8 md:py-20 lg:px-10">
        <div className="grid gap-8 border border-white/10 bg-black p-6 md:grid-cols-2 md:items-center md:p-10 lg:p-12">
          <div>
            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 text-white/60" />
              <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/40">{copy.sundayNewsletter} </p>
            </div>
            <h2 className="mt-4 font-serif text-3xl leading-tight tracking-tight md:text-4xl">{copy.oneGoodRecipeOneUseful} </h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-white/50">{copy.aShortWeeklyLetterOn} </p>
          </div>

          {isSubscribed ? (
            <div className="flex items-center gap-3 border border-white/25 px-5 py-4 text-sm text-white">
              <Check className="h-4 w-4" />{copy.youAreOnTheList} </div>
          ) : (
            <form onSubmit={handleSubscribe} className="flex flex-col gap-3 sm:flex-row">
              <input
                type="email"
                required
                value={subscribedEmail}
                onChange={(event) => setSubscribedEmail(event.target.value)}
                placeholder="your@email.com"
                className="min-w-0 flex-1 border border-white/20 bg-[#080808] px-4 py-3.5 text-sm text-white placeholder:text-white/30 focus:border-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={isSubscribing}
                className="inline-flex items-center justify-center gap-2 bg-white px-6 py-3.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#080808] transition-colors hover:bg-[#d4d4d4]"
              >
                {isSubscribing ? 'Subscribing…' : 'Join the list'}
                <Plus className="h-3.5 w-3.5" />
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
