'use client';

import React, { useState } from 'react';
import { ArrowUpRight, Check, Mail, Plus, ShoppingBag } from 'lucide-react';
import { Cookbook, PurchasableProduct } from '../types';
import { cookbookToProduct } from '../lib/products';
import SmartImage from './SmartImage';
import { LoadingLabel, Skeleton, SkeletonText } from './Skeleton';

interface CookbooksViewProps {
  cookbooks: Cookbook[];
  onAddToCart: (product: PurchasableProduct) => void;
  onSubscribe: (email: string) => Promise<boolean>;
  isSignedIn: boolean;
  onLogin: () => void;
  isLoading?: boolean;
}

const CATEGORIES = [
  { id: 'all', label: 'All editions' },
  { id: 'high-protein', label: 'High protein' },
  { id: 'vegetarian', label: 'Vegetarian' },
  { id: 'air-fryer', label: 'Air fryer' },
  { id: 'bundle', label: 'Bundles' },
];

export default function CookbooksView({
  cookbooks,
  onAddToCart,
  onSubscribe,
  isSignedIn,
  onLogin,
  isLoading,
}: CookbooksViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [subscribedEmail, setSubscribedEmail] = useState<string>('');
  const [isSubscribed, setIsSubscribed] = useState<boolean>(false);
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [addedItem, setAddedItem] = useState<string | null>(null);
  const [authPrompt, setAuthPrompt] = useState<string>('');

  const filteredCookbooks =
    selectedCategory === 'all'
      ? cookbooks
      : cookbooks.filter((book) => book.category === selectedCategory);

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
            <p className="text-[9px] font-semibold uppercase tracking-[0.34em] text-white/50">
              The library
            </p>
          </div>
          <div className="mt-7 grid gap-6 lg:grid-cols-12 lg:items-end">
            <h1 className="font-serif text-[clamp(2.8rem,7vw,6rem)] leading-[0.95] tracking-[-0.035em] lg:col-span-8">
              Cookbooks
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-white/55 lg:col-span-4">
              Digital editions, delivered instantly. Chef-tested recipes, full macro
              breakdowns, and a permanent place in your library.
            </p>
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
          className="mt-8 grid gap-px overflow-hidden border border-white/10 bg-white/10 sm:grid-cols-2 lg:grid-cols-4"
          aria-busy={isLoading}
        >
          {isLoading
            ? (
              <>
                <LoadingLabel label="Loading the cookbook catalogue" />
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={`skeleton-${index}`} className="bg-[#0b0b0b] p-4" aria-hidden="true">
                    <Skeleton className="aspect-[4/5] w-full" />
                    <Skeleton className="mt-5 h-3 w-2/3" />
                    <SkeletonText lines={2} className="mt-4" lineClassName="h-2.5" />
                    <Skeleton className="mt-5 h-9 w-full" />
                  </div>
                ))}
              </>
            )
            : filteredCookbooks.map((book, index) => (
                <article key={book.id} className="group flex flex-col bg-[#0b0b0b]">
                  <div className="relative aspect-[4/5] overflow-hidden bg-[#111111]">
                    <SmartImage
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
                    <span className="absolute bottom-5 left-4 font-mono text-[9px] tracking-[0.2em] text-white/60">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="absolute bottom-4 right-4 flex h-9 w-9 items-center justify-center rounded-full border border-white/30 bg-[#080808]/40 text-white backdrop-blur-sm">
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-[8px] font-semibold uppercase tracking-[0.22em] text-white/40">
                      {book.category.replace('-', ' ')} &middot; digital
                    </p>
                    <h2 className="mt-2 font-serif text-xl leading-snug">{book.title}</h2>
                    <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-white/45">
                      {book.description}
                    </p>

                    {book.features.length > 0 && (
                      <ul className="mt-4 space-y-1.5">
                        {book.features.slice(0, 3).map((feature) => (
                          <li key={feature} className="flex items-start gap-2 text-[10px] leading-relaxed text-white/50">
                            <Check className="mt-0.5 h-3 w-3 flex-none text-white/60" />
                            {feature}
                          </li>
                        ))}
                      </ul>
                    )}

                    {book.macros && (
                      <p className="mt-3 text-[9px] uppercase tracking-[0.16em] text-white/35">
                        {book.macros}
                      </p>
                    )}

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
                        onClick={() => triggerAddToCart(book)}
                        className={`flex items-center gap-1.5 border px-3 py-2 text-[9px] font-bold uppercase tracking-[0.14em] transition-colors ${
                          addedItem === book.id
                            ? 'border-white bg-white text-[#080808]'
                            : 'border-white/20 text-white hover:border-white hover:bg-white hover:text-[#080808]'
                        }`}
                      >
                        {addedItem === book.id ? (
                          <>
                            <Check className="h-3 w-3" /> Added
                          </>
                        ) : (
                          <>
                            <ShoppingBag className="h-3 w-3" /> Add
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
        </div>

        {!isLoading && filteredCookbooks.length === 0 && (
          <div className="mt-8 border border-white/10 px-6 py-16 text-center">
            <p className="font-serif text-2xl text-white/70">Nothing in this category yet.</p>
            <p className="mt-2 text-xs text-white/40">Try another filter or view the full library.</p>
            <button
              onClick={() => setSelectedCategory('all')}
              className="mt-6 border border-white/25 px-5 py-3 text-[9px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:border-white hover:bg-white hover:text-[#080808]"
            >
              View all editions
            </button>
          </div>
        )}
      </section>

      {/* Included strip */}
      <section className="border-y border-white/10 bg-[#0b0b0b]">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 divide-y divide-white/10 px-5 md:grid-cols-3 md:divide-x md:divide-y-0 md:px-8 lg:px-10">
          {[
            ['Instant access', 'Your download link appears in My Library immediately after payment.'],
            ['Lifetime updates', 'Every future revision of your edition is added at no extra cost.'],
            ['Cook with confidence', 'Macros, substitutions, and storage guidance on every recipe.'],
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
        <div className="grid gap-8 border border-white/10 bg-[#0b0b0b] p-6 md:grid-cols-2 md:items-center md:p-10 lg:p-12">
          <div>
            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 text-white/60" />
              <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/40">
                Sunday newsletter
              </p>
            </div>
            <h2 className="mt-4 font-serif text-3xl leading-tight tracking-tight md:text-4xl">
              One good recipe. One useful idea.
            </h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-white/50">
              A short weekly letter on cooking, nutrition, and the small habits that make
              the difference. No noise, no daily upsells.
            </p>
          </div>

          {isSubscribed ? (
            <div className="flex items-center gap-3 border border-white/25 px-5 py-4 text-sm text-white">
              <Check className="h-4 w-4" />
              You are on the list. Welcome in.
            </div>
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
