import BrandMark from '../src/components/BrandMark';
import { Skeleton } from '../src/components/Skeleton';

/** Route-level splash shown while the app shell and catalog hydrate. */
export default function Loading() {
  return (
    <div className="min-h-dvh bg-[#080808] px-5 py-24 text-white md:px-10">
      <div className="mx-auto flex max-w-[1440px] flex-col items-center text-center">
        <BrandMark size={84} priority />
        <p className="mt-6 font-serif text-2xl">Fit Kaizen</p>
        <p className="mt-2 text-[9px] uppercase tracking-[0.32em] text-white/35">
          Unlock your potential
        </p>
        <span role="status" className="sr-only">
          Loading Fit Kaizen
        </span>
        <div className="mt-12 w-full max-w-5xl space-y-4">
          <Skeleton className="h-10 w-2/3 max-w-md" />
          <Skeleton className="h-4 w-full max-w-xl" />
          <Skeleton className="h-4 w-4/5 max-w-lg" />
          <div className="grid gap-4 pt-8 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-40 w-full" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
