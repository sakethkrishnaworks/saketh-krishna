'use client';

import {PlanBookChoice} from './PlanBookChoice';
import {isPlan} from '../lib/planBooks';
import { useCallback, useState } from 'react';
import { BookOpen, ArrowRight } from 'lucide-react';
import { Cookbook, PurchaseRecord } from '../types';
import { BUNDLE_CONTENTS, kindLabel } from '../lib/products';
import ReaderModal from './ReaderModal';
import SmartImage from './SmartImage';
import { LoadingLabel, Skeleton, SkeletonText } from './Skeleton';

interface PurchaseLibraryViewProps {
  refresh:()=>Promise<unknown>;
  purchases: PurchaseRecord[];
  cookbooks: Cookbook[];
  isSignedIn: boolean;
  isLoading?: boolean;
  onLogin: () => void;
  onBrowseCookbooks: () => void;
}

export default function PurchaseLibraryView({
  purchases,refresh,
  cookbooks,
  isSignedIn,
  isLoading = false,
  onLogin,
  onBrowseCookbooks,
}: PurchaseLibraryViewProps) {
  const [readerTarget, setReaderTarget] = useState<{ purchase: PurchaseRecord; cookbookId: string; title: string } | null>(null);
  const owned=new Set(purchases.flatMap(p=>p.cookbook_id?[p.cookbook_id,...(BUNDLE_CONTENTS[p.cookbook_id]??[])]:[]));
  const closeReader = useCallback(() => setReaderTarget(null), []);
  const activeTarget = readerTarget && purchases.some((purchase) => purchase.id === readerTarget.purchase.id)
    ? readerTarget
    : null;

  if (!isSignedIn) {
    return (
      <div className="mx-auto max-w-6xl px-5 py-10 md:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="mb-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-orange-300">Your collection</p>
            <h1 className="mt-1 font-serif text-4xl leading-tight tracking-tight text-white md:text-5xl">
              My Library
            </h1>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/80">Open your purchased cookbooks and programs here.</p>
          </div>
          <div className="bg-[#111111] border border-[#262626] rounded-xl p-8 text-center">
            <BookOpen className="w-12 h-12 text-[#ffffff] mx-auto mb-4 opacity-50" />
            <h3 className="font-serif text-lg text-white font-semibold mb-2">Sign in to view your library</h3>
            <p className="font-sans text-xs text-white/85 mb-6">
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
    <div className="mx-auto max-w-6xl px-5 py-10 md:px-8">
      <div className="mx-auto max-w-6xl">
        {/* Title */}
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-orange-300">Your collection</p>
          <h1 className="mt-1 font-serif text-4xl leading-tight tracking-tight text-white md:text-5xl">
            My Library
          </h1>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/80">Open your purchased cookbooks and programs here.</p>
        </div>

        {isLoading ? (
          <div className="library-grid grid gap-4 md:grid-cols-2" aria-busy="true">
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
          <div className="flex flex-wrap items-center justify-between gap-8 overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-br from-[#291e18] to-[#121212] p-6 sm:p-10">
            <div className="max-w-sm">
              <BookOpen size={34} className="mb-5 text-orange-300"/>
              <h2 className="font-serif text-3xl font-semibold">Your library is empty</h2>
              <p className="mt-2 mb-6 text-base text-white/85">Preview a recipe before you buy. Your cookbook will appear here after payment.</p>
              <button onClick={onBrowseCookbooks} className="inline-flex items-center gap-3 rounded-full bg-[#ff854d] px-5 py-3 font-bold text-black hover:bg-orange-300">
                Browse cookbooks <ArrowRight size={18}/>
              </button>
            </div>
            <div aria-hidden="true" className="flex items-center pl-4">
              {cookbooks.filter(book=>book.image).slice(0,2).map((book,i)=>
                <SmartImage key={book.id} src={book.image} alt="" className={'h-40 w-28 rounded-lg object-contain drop-shadow-xl sm:h-52 sm:w-36 '+(i?'rotate-6 -ml-5':'-rotate-6')}/>)}
            </div>
          </div>
        ) : (
          <div className="library-grid grid gap-4 md:grid-cols-2">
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
                    <div className="w-24 md:w-32 flex-shrink-0 bg-[#262626] overflow-hidden">
                      <SmartImage
                        src={latestCookbook?.image ?? purchase.image ?? ''}
                        alt={purchase.title}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="flex-1 min-w-0 p-4 flex flex-col justify-between">
                      <div>
                        <span className="text-xs font-sans font-bold tracking-wider text-[#ffffff] uppercase">{kindLabel(kind)}</span>
                        <h3 className="font-serif text-xl text-white font-semibold leading-tight break-words">
                          {purchase.title}
                        </h3>
                        <span className="text-xs font-sans text-white/85 mt-1 block">
                          Purchased{' '}
                          {new Date(purchase.purchased_at).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-2.5 flex-wrap">
                        {kind === 'cookbook' && productId && (pdfUrl || !includedBooks.length) ? (
                          <button
                            type="button"
                            onClick={() => setReaderTarget({ purchase, cookbookId: productId, title: purchase.title })}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#ffffff] text-[#080808] rounded-lg font-sans text-xs font-bold tracking-wider uppercase hover:bg-[#d4d4d4] transition-all"
                          >
                            <BookOpen className="w-3 h-3" aria-hidden="true" /> Read Book
                          </button>
                        ) : includedBooks.length > 0 ? (
                          includedBooks.map((book) => (
                            <button
                              key={book.id}
                              type="button"
                              onClick={() => setReaderTarget({ purchase, cookbookId: book.id, title: book.title })}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#111111] border border-[#ffffff]/40 text-[#ffffff] rounded-lg font-sans text-xs font-bold tracking-wider uppercase hover:bg-[#ffffff]/10 transition-all"
                            >
                              <BookOpen className="w-3 h-3" aria-hidden="true" /> {book.title}
                            </button>
                          ))
                        ) : (
                          isPlan(kind)?null:<span className="text-xs font-sans text-white/85 italic">
                            {kind === 'cookbook' ? 'PDF coming soon' : 'Show this entry at your session'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  {isPlan(kind)&&purchase.razorpay_payment_id&&<PlanBookChoice plan={purchase} books={cookbooks} owned={owned} refresh={refresh}
                    read={(cookbookId,title)=>setReaderTarget({purchase,cookbookId,title})}/>}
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
