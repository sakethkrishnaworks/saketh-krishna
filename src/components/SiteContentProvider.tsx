'use client';

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { indiaDay } from '../lib/promo';
import { supabase } from '../lib/supabase';
import {
  DEFAULT_SITE_CONTENT,
  SITE_CONTENT_UPDATED_EVENT,
  SiteContent,
  normalizeSiteContent,
} from '../lib/siteContent';

interface SiteContentContextValue {
  day: string;
  content: SiteContent;
  loading: boolean;
  live: boolean;
  refresh: () => Promise<void>;
}

const SiteContentContext = createContext<SiteContentContextValue | null>(null);

/**
 * Loads the single `site_content` document and keeps every public page in sync.
 * Missing tables or an offline backend fall back to the bundled defaults so the
 * marketing site never renders blank.
 */
export function SiteContentProvider({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<SiteContent>(DEFAULT_SITE_CONTENT);
  const [loading, setLoading] = useState(true);
  const [live, setLive] = useState(false);
  const mounted = useRef(true);

  const refresh = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('site_content')
        .select('content')
        .eq('key', 'site')
        .maybeSingle();

      if (!mounted.current) return;
      if (error) {
        console.info('[site-content] Using bundled content:', error.message);
        setLive(false);
      } else {
        setContent(normalizeSiteContent(data?.content));
        setLive(Boolean(data));
      }
    } catch (err) {
      if (!mounted.current) return;
      console.info('[site-content] Using bundled content:', err);
      setLive(false);
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    void refresh();

    const channel = supabase
      .channel('realtime-site-content')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'site_content' },
        (payload) => {
          const row = payload.new as { content?: unknown } | null;
          if (row?.content) setContent(normalizeSiteContent(row.content));
        }
      )
      .subscribe();

    const onLocalUpdate = () => void refresh();
    const onFocus = () => void refresh();
    window.addEventListener(SITE_CONTENT_UPDATED_EVENT, onLocalUpdate);
    window.addEventListener('focus', onFocus);

    return () => {
      mounted.current = false;
      window.removeEventListener(SITE_CONTENT_UPDATED_EVENT, onLocalUpdate);
      window.removeEventListener('focus', onFocus);
      supabase.removeChannel(channel);
    };
  }, [refresh]);

  const [day, setDay] = useState(() => indiaDay());
  useEffect(() => {
    const tick = () => setDay(indiaDay());
    const timer = window.setInterval(tick, 15000);
    window.addEventListener('focus', tick);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', tick);
    };
  }, []);

  const value = useMemo(
    () => {
      const format = (text: string) => text.replace(/\{fee\}|₹299(?!\d)/g, '₹' + content.consultationFee);
      const training = { ...content.training };
      for (const key of ['intro', 'packagesBody', 'depositTitle', 'depositNote'] as const) {
        training[key] = format(training[key]);
      }
      const Consultation = { ...content.pages.Consultation };
      for (const key of Object.keys(Consultation) as Array<keyof typeof Consultation>) {
        Consultation[key] = format(Consultation[key]);
      }
      return { day, content: { ...content, training, pages: { ...content.pages, Consultation } }, loading, live, refresh };
    },
    [day, content, loading, live, refresh]
  );

  return <SiteContentContext.Provider value={value}>{children}</SiteContentContext.Provider>;
}

export function useSiteContent(): SiteContentContextValue {
  const context = useContext(SiteContentContext);
  if (!context) {
    throw new Error('useSiteContent must be used inside SiteContentProvider.');
  }
  return context;
}
