'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Flower2, MoonStar, Snowflake, Sparkle, Sun } from 'lucide-react';
import { bestOffer } from '../lib/promo';
import { useSiteContent } from './SiteContentProvider';

function theme(name: string) {
  if (/christmas|new year|black friday|cyber monday/i.test(name))
    return { Icon: Snowflake, colors: ['#e2f7ff', '#77caff', '#ffe6a4'] };
  if (/eid|ramadan|bakrid/i.test(name))
    return { Icon: MoonStar, colors: ['#85f4cf', '#ffe4a1', '#fffbea'] };
  if (/holi|onam|bathukamma|ugadi|navaratri|easter|valentine|women/i.test(name))
    return { Icon: Flower2, colors: ['#ff80bf', '#ffcc54', '#94ebbe', '#bb92ff'] };
  if (/pongal|sankranti|bhogi|vishu/i.test(name))
    return { Icon: Sun, colors: ['#ffae56', '#fce392', '#a9e88d'] };
  return { Icon: Sparkle, colors: ['#ffe1a0', '#ff9655', '#fff6dc'] };
}

export function FestivalBurst({ name }: { name: string }) {
  const layer = useRef<HTMLDivElement>(null);
  const { Icon, colors } = theme(name);
  useEffect(() => {
    const root = layer.current;
    if (!root || !root.animate) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reduced.matches) return;
    const animations = Array.from(root.children).map((node, i) => {
      const side = i % 2 ? -1 : 1;
      const distance = side * (5 + (i * 13) % 27);
      const spin = side * (120 + (i * 37) % 260);
      return node.animate([
        { transform: 'translate(0,0) scale(.3)', opacity: 0 },
        { transform: `translate(${distance * .5}vw,-21vh) rotate(${spin * .25}deg)`, opacity: .96, offset: .22 },
        { transform: `translate(${distance * .8}vw,-25vh) rotate(${spin * .5}deg)`, opacity: .82, offset: .44 },
        { transform: `translate(${distance}vw,30vh) rotate(${spin}deg) scale(.55)`, opacity: 0 },
      ], { duration: 2200 + (i * 71) % 950, delay: (i * 103) % 800, easing: 'ease-out' });
    });
    // A background tab should not use up the celebration before the visitor sees it.
    const syncVisibility = () => animations.forEach(animation => {
      if (animation.playState === 'finished' || animation.playState === 'idle') return;
      if (document.hidden) animation.pause();
      else animation.play();
    });
    syncVisibility();
    document.addEventListener('visibilitychange', syncVisibility);
    const stop = () => animations.forEach(animation => animation.cancel());
    reduced.addEventListener('change', stop);
    return () => {
      document.removeEventListener('visibilitychange', syncVisibility);
      stop();
      reduced.removeEventListener('change', stop);
    };
  }, [name]);
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div ref={layer} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[90] overflow-hidden motion-reduce:hidden">
      {Array.from({ length: 48 }, (_, i) => (
        <span key={i} className="absolute opacity-0" style={{
          [i % 2 ? 'right' : 'left']: '1%', top: (42 + (i * 17) % 47) + '%',
          color: colors[Math.floor(i / 2) % colors.length],
        }}>
          {i % 3 === 0 ? <Icon size={15 + (i * 7) % 15} strokeWidth={1.6} /> :
            <span className="block h-3 w-1.5 rounded-sm bg-current" />}
        </span>
      ))}
    </div>, document.body
  );
}

export function FestivalGreeting({ name }: { name: string }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    // The homepage welcome dialog occupies the top layer until dismissed.
    let welcome: Element | null = null;
    let timer: number;
    function show() {
      setVisible(true);
      timer = window.setTimeout(() => setVisible(false), 5500);
    }
    const frame = requestAnimationFrame(() => {
      welcome = document.querySelector('dialog.client-welcome[open]');
      if (welcome) welcome.addEventListener('close', show, { once: true });
      else show();
    });
    return () => {
      cancelAnimationFrame(frame);
      welcome?.removeEventListener('close', show);
      window.clearTimeout(timer);
    };
  }, []);
  if (!visible) return null;
  return <>
    <FestivalBurst name={name}/>
    {createPortal(<div role="status" className="festival-greeting">
      <strong>Happy {name}!</strong>
      <span>Warm wishes from Team FitKaizen</span>
    </div>, document.body)}
  </>;
}

export default function FestivalCelebration() {
  const { content, day, loading } = useSiteContent();
  const { festival } = bestOffer(content.festivals, undefined, day);
  if (loading || !festival) return null;
  return <FestivalGreeting key={festival} name={festival} />;
}
