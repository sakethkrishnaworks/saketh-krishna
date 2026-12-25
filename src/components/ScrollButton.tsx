'use client';

import { useEffect, useState } from 'react';
import { ArrowDown } from 'lucide-react';

function scrollRange() {
  return document.documentElement.scrollHeight - window.innerHeight;
}

export default function ScrollButton() {
  const [direction, setDirection] = useState<'up' | 'down' | null>(null);

  useEffect(() => {
    function update() {
      const range = scrollRange();
      setDirection(range <= 1 ? null : window.scrollY >= range / 2 ? 'up' : 'down');
    }

    const observer = new ResizeObserver(update);
    observer.observe(document.body);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, { passive: true });
    update();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update);
    };
  }, []);

  if (!direction) return null;
  const up = direction === 'up';
  const label = up ? 'Scroll to top' : 'Scroll to bottom';

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => window.scrollTo({
        top: up ? 0 : scrollRange(),
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      })}
      className="fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-[80] grid size-12 place-items-center rounded-full border border-orange-200/40 bg-[#151515]/95 text-orange-200 shadow-lg shadow-black/40 backdrop-blur-sm hover:bg-orange-200 hover:text-black active:scale-95 md:right-7 md:bottom-7 motion-safe:transition"
    >
      <ArrowDown aria-hidden="true" size={22} className={`motion-safe:transition-transform motion-safe:duration-300 ${up ? 'rotate-180' : ''}`} />
    </button>
  );
}
