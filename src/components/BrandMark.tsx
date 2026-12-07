interface BrandMarkProps {
  size?: number;
  className?: string;
  priority?: boolean;
  alt?: string;
}

/**
 * The Fit Kaizen brush-ring mark. Renders a responsive srcset so small
 * placements (header, admin rail) never download the full-size asset.
 */
export default function BrandMark({
  size = 48,
  className = '',
  priority = false,
  alt = 'Fit Kaizen',
}: BrandMarkProps) {
  const prioritySrc = size <= 64 ? '/brand/logo-128.png' : '/brand/logo-256.png';
  const responsive = priority
    ? {}
    : {
        srcSet:
          '/brand/logo-64.png 64w, /brand/logo-128.png 128w, /brand/logo-256.png 256w, /brand/logo-512.png 512w',
        sizes: `${size}px`,
      };

  return (
    <img
      {...responsive}
      src={priority ? prioritySrc : '/brand/logo-256.png'}
      width={size}
      height={size}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={priority ? 'high' : 'auto'}
      draggable={false}
      className={`brand-mark ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
