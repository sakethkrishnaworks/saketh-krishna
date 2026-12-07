'use client';

import { useCallback, useState } from 'react';
import { BookOpen, ArrowRight } from 'lucide-react';
import { Cookbook, PurchaseRecord } from '../types';
import { BUNDLE_CONTENTS, kindLabel } from '../lib/products';
import ReaderModal from './ReaderModal';
import SmartImage from './SmartImage';
import { LoadingLabel, Skeleton, SkeletonText } from './Skeleton';

interface PurchaseLibraryViewProps {
  purchases: PurchaseRecord[];
  cookbooks: Cookbook[];
  isSignedIn: boolean;
  isLoading?: boolean;
  onLogin: () => void;
  onBrowseCookbooks: () => void;
}

export default function PurchaseLibraryView({
  purchases,
  cookbooks,
  isSignedIn,
  isLoading = false,
  onLogin,
  onBrowseCookbooks,
}: PurchaseLibraryViewProps) {
  const [readerTarget, setReaderTarget] = useState<{ purchase: PurchaseRecord; cookbookId: string; title: string } | null>(null);
  const closeReader = useCallback(() => setReaderTarget(null), []);
  const activeTarget = readerTarget && purchases.some((purchase) => purchase.id === readerTarget.purchase.id)
    ? readerTarget
    : null;

  if (!isSignedIn) {
    return (
      <div className="min-h-screen bg-[#080808] px-5 pb-16 pt-28 safe-bottom md:px-8 md:pt-36 lg:px-10">
        <div className="mx-auto max-w-6xl">
          <div className="mb-10 border-b border-white/10 pb-8">
            <p className="text-[9px] font-semibold uppercase tracking-[0.3em] text-white/40">Your collection</p>
            <h1 className="mt-4 font-serif text-4xl leading-tight tracking-tight text-white md:text-5xl">
              My Library
            </h1>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/50">Every cookbook and program you own, in one place.</p>
          </div>
          <div className="bg-[#111111] border border-[#262626] rounded-xl p-8 text-center">
            <BookOpen className="w-12 h-12 text-[#ffffff] mx-auto mb-4 opacity-50" />
            <h3 className="font-serif text-lg text-white font-semibold mb-2">Sign in to view your library</h3>
            <p className="font-sans text-xs text-[#a3a3a3] mb-6">
              Access all your purchased cookbooks in one place.
            </p>
            <button
              onClick={onLogin}
              className="bg-[#ffffff] text-[#080808] px-6 py-3 rounded-lg font-sans text-xs font-bold tracking-wider uppercase hover:bg-[#d4d4d4] transition-all"
            >
              Sign In With Google
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#080808] px-5 pb-16 pt-28 safe-bottom md:px-8 md:pt-36 lg:px-10">
      <div className="mx-auto max-w-6xl">
        {/* Title */}
        <div className="mb-10 border-b border-white/10 pb-8">
          <p className="text-[9px] font-semibold uppercase tracking-[0.3em] text-white/40">Your collection</p>
          <h1 className="mt-4 font-serif text-4xl leading-tight tracking-tight text-white md:text-5xl">
            My Library
          </h1>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/50">Every cookbook and program you own, in one place.</p>
        </div>

        {isLoading ? (
          <div className="grid gap-3.5 md:grid-cols-2" aria-busy="true">
            <LoadingLabel label="Loading your library" />
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={`library-loading-${index}`}
                className="overflow-hidden rounded-xl border border-[#262626] bg-[#111111]"
                aria-hidden="true"
              >
                <div className="flex items-stretch">
                  <Skeleton className="h-24 w-24 flex-none md:h-28 md:w-28" />
                  <div className="flex-1 space-y-3 p-4">
                    <Skeleton className="h-2.5 w-16" />
                    <Skeleton className="h-4 w-3/4" />
                    <SkeletonText lines={2} lineClassName="h-2.5" />
                    <Skeleton className="h-8 w-28" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : purchases.length === 0 ? (
          <div className="bg-[#111111] border border-[#262626] rounded-xl p-8 text-center">
            <BookOpen className="w-12 h-12 text-[#ffffff] mx-auto mb-4 opacity-50" />
            <h3 className="font-serif text-lg text-white font-semibold mb-2">Your library is empty</h3>
            <p className="font-sans text-xs text-[#a3a3a3] mb-6">Purchase a cookbook to get started.</p>
            <button
              onClick={onBrowseCookbooks}
              className="bg-[#ffffff] text-[#080808] px-6 py-3 rounded-lg font-sans text-xs font-bold tracking-wider uppercase hover:bg-[#d4d4d4] transition-all inline-flex items-center gap-2"
            >
              Browse Cookbooks <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="grid gap-3.5 md:grid-cols-2">
            {purchases.map((purchase) => {
              const productId = purchase.product_id ?? purchase.cookbook_id;
              const kind = purchase.product_kind ?? 'cookbook';
              const latestCookbook = kind === 'cookbook' && purchase.cookbook_id
                ? cookbooks.find((book) => book.id === purchase.cookbook_id)
                : undefined;
              const pdfUrl = latestCookbook?.pdfUrl ?? purchase.pdf_url ?? undefined;
              const includedBooks = kind === 'cookbook' && productId
                ? (BUNDLE_CONTENTS[productId] ?? [])
                    .map((id) => cookbooks.find((book) => book.id === id))
                    .filter((book): book is Cookbook => Boolean(book))
                : [];

              return (
                <div
                  key={purchase.id}
                  className="bg-[#111111] hover:bg-[#171717] border border-[#262626] hover:border-[#ffffff]/30 rounded-xl transition-all duration-200 overflow-hidden"
                >
                  <div className="flex items-stretch">
                    <div className="w-24 h-24 md:w-28 md:h-28 flex-shrink-0 bg-[#262626] overflow-hidden">
                      <SmartImage
                        src={latestCookbook?.image ?? purchase.image ?? ''}
                        alt={purchase.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0 p-4 flex flex-col justify-between">
                      <div>
                        <span className="text-[8px] font-sans font-bold tracking-wider text-[#ffffff] uppercase">{kindLabel(kind)}</span>
                        <h3 className="font-serif text-sm md:text-base text-white font-semibold leading-tight line-clamp-1">
                          {purchase.title}
                        </h3>
                        <span className="text-[8px] font-sans text-[#a3a3a3] mt-1 block">
                          Purchased{' '}
                          {new Date(purchase.purchased_at).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-2.5 flex-wrap">
                        {pdfUrl && purchase.cookbook_id ? (
                          <button
                            type="button"
                            onClick={() => setReaderTarget({ purchase, cookbookId: purchase.cookbook_id as string, title: purchase.title })}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#ffffff] text-[#080808] rounded-lg font-sans text-[10px] font-bold tracking-wider uppercase hover:bg-[#d4d4d4] transition-all"
                          >
                            <BookOpen className="w-3 h-3" aria-hidden="true" /> Read Book
                          </button>
                        ) : includedBooks.length > 0 ? (
                          includedBooks.map((book) => (
                            <button
                              key={book.id}
                              type="button"
                              onClick={() => setReaderTarget({ purchase, cookbookId: book.id, title: book.title })}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#111111] border border-[#ffffff]/40 text-[#ffffff] rounded-lg font-sans text-[9px] font-bold tracking-wider uppercase hover:bg-[#ffffff]/10 transition-all"
                            >
                              <BookOpen className="w-3 h-3" aria-hidden="true" /> {book.title}
                            </button>
                          ))
                        ) : (
                          <span className="text-[10px] font-sans text-[#a3a3a3] italic">
                            {kind === 'cookbook' ? 'PDF coming soon' : 'Show this entry at your session'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      {activeTarget && (
        <ReaderModal
          key={`${activeTarget.purchase.id}:${activeTarget.cookbookId}`}
          cookbookId={activeTarget.cookbookId}
          title={activeTarget.title}
          userLabel={activeTarget.purchase.user_id ? `Reader ${activeTarget.purchase.user_id.slice(0, 8)}` : 'Personal reader'}
          onClose={closeReader}
        />
      )}
    </div>
  );
}
