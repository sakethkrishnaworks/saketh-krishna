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
