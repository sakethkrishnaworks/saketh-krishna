'use client';

import { ImgHTMLAttributes, useEffect, useRef, useState } from 'react';

type SmartImageProps = ImgHTMLAttributes<HTMLImageElement> & {
  /** Load immediately (above-the-fold hero images). Defaults to lazy. */
  eager?: boolean;
};

/**
 * Drop-in <img> replacement that paints a shimmer while the asset loads and
 * fades the image in. It intentionally keeps the native img element so it can
 * slot into existing layouts without adding a wrapper box.
 */
export default function SmartImage({
  className = '',
  eager = false,
  src,
  alt = '',
  onLoad,
  onError,
  ...rest
}: SmartImageProps) {
  const ref = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
    const image = ref.current;
    if (image?.complete && image.naturalWidth > 0) setLoaded(true);
  }, [src]);

  return (
    <img
      {...rest}
      ref={ref}
      src={src}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={eager ? 'high' : 'auto'}
      onLoad={(event) => {
        setLoaded(true);
        onLoad?.(event);
      }}
      onError={(event) => {
        setFailed(true);
        onError?.(event);
      }}
      className={`${className} ${
        loaded ? 'is-loaded' : failed ? 'img-failed' : 'img-skeleton'
      }`.trim()}
    />
  );
}
