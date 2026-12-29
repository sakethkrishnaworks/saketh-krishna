interface SkeletonProps {
  className?: string;
}

/** A single shimmering placeholder block. Decorative; pair with a status label. */
export function Skeleton({ className = '' }: SkeletonProps) {
  return <span aria-hidden="true" className={`skeleton block ${className}`} />;
}

interface SkeletonTextProps {
  lines?: number;
  className?: string;
  lineClassName?: string;
}

/** Paragraph-shaped placeholder with a shorter final line. */
export function SkeletonText({
  lines = 3,
  className = '',
  lineClassName = 'h-3',
}: SkeletonTextProps) {
  return (
    <span aria-hidden="true" className={`block space-y-2.5 ${className}`}>
      {Array.from({ length: lines }).map((_, index) => (
        <Skeleton
          key={index}
          className={`${lineClassName} ${index === lines - 1 ? 'w-2/3' : 'w-full'}`}
        />
      ))}
    </span>
  );
}

interface SkeletonRowsProps {
  rows?: number;
  className?: string;
  rowClassName?: string;
}

/** Table/list placeholder rows. */
export function SkeletonRows({
  rows = 4,
  className = '',
  rowClassName = 'h-14',
}: SkeletonRowsProps) {
  return (
    <div aria-hidden="true" className={`space-y-px ${className}`}>
      {Array.from({ length: rows }).map((_, index) => (
        <Skeleton key={index} className={`${rowClassName} w-full`} />
      ))}
    </div>
  );
}

/** Accessible label for a region that is currently showing skeletons. */
export function LoadingLabel({ label = 'Loading' }: { label?: string }) {
  return (
    <span role="status" className="sr-only">
      {label}
    </span>
  );
}

type PlaceholderLayout = 'list' | 'conversation' | 'cards' | 'document' | 'receipt' | 'summary';

export function ContentSkeleton({label,layout='list',rows=3}:{
  label:string; layout?:PlaceholderLayout; rows?:number;
}) {
  return <div className="w-full min-w-0" data-placeholder={layout}>
    <LoadingLabel label={label}/>
    <div aria-hidden="true" className="space-y-3">
      {layout==='document' ? (
        <div className="mx-auto w-full max-w-sm rounded-xl border border-white/10 bg-white/5 p-5">
          <Skeleton className="mb-5 aspect-video w-full"/>
          <Skeleton className="mb-6 h-6 w-3/4"/>
          <div className="grid grid-cols-2 gap-5"><SkeletonText lines={5}/><SkeletonText lines={4}/></div>
        </div>
      ) : layout==='conversation' ? (
        <div className="space-y-5 rounded-2xl border border-white/10 p-4">
          <Skeleton className="h-4 w-1/3"/>
          <Skeleton className="h-16 w-2/3"/>
          <Skeleton className="ml-auto h-20 w-3/5"/>
          <Skeleton className="h-14 w-1/2"/>
          <Skeleton className="h-24 w-full"/>
        </div>
      ) : layout==='cards' ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({length:rows},(_,i)=><div key={i} className="space-y-5 rounded-2xl border border-white/10 p-5">
            <Skeleton className="h-4 w-2/5"/><Skeleton className="h-9 w-3/5"/><SkeletonText lines={2}/>
          </div>)}
        </div>
      ) : layout==='summary' || layout==='receipt' ? (
        <div className="space-y-5 rounded-2xl border border-white/10 p-6">
          {layout==='receipt' && <Skeleton className="h-12 w-12"/>}
          <Skeleton className="h-7 w-2/3"/><SkeletonText lines={3}/>
          <Skeleton className="h-12 w-full"/><Skeleton className="h-10 w-1/2"/>
        </div>
      ) : Array.from({length:rows},(_,i)=><div key={i} className="flex items-center gap-5 rounded-xl border border-white/10 p-5">
        <SkeletonText lines={2} className="min-w-0 flex-1"/><Skeleton className="h-6 w-1/5"/>
      </div>)}
    </div>
  </div>;
}
