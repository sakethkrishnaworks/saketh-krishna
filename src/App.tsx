'use client';

import dynamic from 'next/dynamic';
import { ContentSkeleton } from './components/Skeleton';
import AppSkeleton from './components/AppSkeleton';
import { useState, useEffect, useLayoutEffect, useCallback } from 'react';
import { AccountNav, AccountReminder, Billing, Support, sections } from './components/Account';
import { BUNDLE_CONTENTS } from './lib/products';
import { changePath, paths, pageAt, fitnessPages, type FitnessPage } from './lib/pages';
import Fitness from './components/Fitness';
import DailyCheckin from './components/DailyCheckin';
import Header from './components/Header';
import FestivalCelebration from './components/FestivalCelebration';
import DietIntake from './components/DietIntake';
import HomeView from './components/HomeView';
import CookbooksView from './components/CookbooksView';
import AdminWorkspace from './components/AdminWorkspace';
import StoryView from './components/StoryView';
import HealthCalculator from './components/HealthCalculator';
import TestimonialsView from './components/TestimonialsView';
import ConsultationConfirmation from './components/ConsultationConfirmation';
import type { TrainingBooking } from './types';
import ScrollButton from './components/ScrollButton';
import Footer from './components/Footer';
import CartDrawer from './components/CartDrawer';
import { ToastProvider, useToast } from './components/ToastProvider';
import { SiteContentProvider } from './components/SiteContentProvider';
import BrandMark from './components/BrandMark';
import { ActiveTab, CartItem, CoachingPlan, Consultation, Cookbook, Course, EventSession, Subscriber, DietPlan, PurchaseRecord, PurchasePayload, PurchasableProduct } from './types';
import { loginRedirect } from './lib/loginRedirect';
import { supabase, probeSupabase } from './lib/supabase';
import {
  COACHING_PLANS,
  CONSULTATIONS,
  COOKBOOKS_DATA,
  COURSES,
  DIET_PLANS,
  EVENTS_DATA,
} from './data';
import { isAuthorizedAdminEmail } from './lib/admins';
import { normalizeCookbook, normalizeEvent, normalizePurchase } from './lib/normalize';
import { normalizeCartItems, mergeCart, cookbookToProduct, dietPlanToProduct, coachingPlanToProduct, consultationToProduct, courseToProduct } from './lib/products';
import { User } from '@supabase/supabase-js';

const AdminDashboard = dynamic(()=>import('./components/AdminDashboard'),{
  loading:()=> <div className="p-6"><ContentSkeleton layout="cards" label="Loading admin dashboard" rows={4}/></div>,
});
const MemberDashboard = dynamic(()=>import('./components/MemberDashboard'),{
  loading:()=> <div className="pt-2"><ContentSkeleton layout="cards" label="Loading member dashboard" rows={4}/></div>,
});
const PurchaseLibraryView = dynamic(()=>import('./components/PurchaseLibraryView'),{
  loading:()=> <div className="pt-2"><ContentSkeleton layout="list" label="Loading library" rows={4}/></div>,
});
const ConsultationView = dynamic(()=>import('./components/ConsultationView'),{
  loading:()=> <div className="mx-auto max-w-6xl px-5 pt-28"><ContentSkeleton layout="cards" label="Loading consultation options" rows={4}/></div>,
});
const CoachingView = dynamic(()=>import('./components/CoachingView'),{
  loading:()=> <div className="mx-auto max-w-6xl px-5 pt-28"><ContentSkeleton layout="cards" label="Loading coaching options" rows={4}/></div>,
});
const ServicesView = dynamic(()=>import('./components/ServicesView'),{
  loading:()=> <div className="mx-auto max-w-6xl px-5 pt-28"><ContentSkeleton layout="list" label="Loading services" rows={4}/></div>,
});
const ResourcesView = dynamic(()=>import('./components/ResourcesView'),{
  loading:()=> <div className="mx-auto max-w-6xl px-5 pt-28"><ContentSkeleton layout="cards" label="Loading resources" rows={4}/></div>,
});

function cartStorageKey(userId?: string | null): string {
  // Carts are scoped per account so a shared browser can't leak items between
  // two signed-in users. Guest selections stay in session storage for this tab.
  return userId ? `saketh_cart_${userId}` : 'saketh_cart';
}

/** Apply one Supabase realtime payload to a state list, normalizing the row. */
function applyRealtimeUpdate<T extends { id: string }>(
  payload: { eventType?: string; new?: any; old?: any },
  setter: (updater: (prev: T[]) => T[]) => void,
  normalize: (row: any) => T = (row) => row as T
) {
  if (payload.eventType === 'INSERT' && payload.new) {
    setter((prev) => [...prev, normalize(payload.new)]);
  } else if (payload.eventType === 'UPDATE' && payload.new) {
    setter((prev) => prev.map((item) => (item.id === payload.new.id ? normalize(payload.new) : item)));
  } else if (payload.eventType === 'DELETE' && payload.old) {
    setter((prev) => prev.filter((item) => item.id !== payload.old.id));
  }
}

function AppContent() {
  const { toast } = useToast();

  const [receipt,setReceipt] = useState<TrainingBooking | null>(null);
  const [activeTab, showTab] = useState<ActiveTab>('home');
  // Reset after the new view commits, before paint. A smooth scroll can be
  // interrupted by the mobile menu unlocking or the destination changing height.
  const [navigation, setNavigation] = useState(0);
  useLayoutEffect(() => {
    if (!navigation) return;
    const reset = () => window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    reset();
    const frame = requestAnimationFrame(reset);
    return () => cancelAnimationFrame(frame);
  }, [navigation]);

  const setActiveTab = useCallback((tab: ActiveTab) => {
    if (tab !== 'confirmation') setReceipt(null);
    changePath(paths[tab]);
    showTab(tab);
    setNavigation(n => n + 1);
  }, []);
  useEffect(() => {
    const openSection = () => {
      const tab = new URLSearchParams(window.location.search).get('account');
      const page = pageAt(location.pathname);
      const legacy = page === 'home' && sections.find(section => section.tab === tab);
      if (legacy) changePath(paths[legacy.tab], true);
      showTab(legacy ? legacy.tab : page);
    };
    openSection();
    window.addEventListener('pageshow', openSection);
    window.addEventListener('popstate', openSection);
    return () => {
      window.removeEventListener('pageshow', openSection);
      window.removeEventListener('popstate', openSection);
    };
  }, []);
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<{ id: string; admin: boolean; failed: boolean } | null>(null);
  const [retryRole, setRetryRole] = useState(0);
  const checkingRole = Boolean(user && role?.id !== user.id);
  const isAdmin = Boolean(user && !checkingRole && role?.admin);
  const [loading, setLoading] = useState<boolean>(true);
  const [isCatalogLoading, setIsCatalogLoading] = useState<boolean>(true);
  const [catalogSource, setCatalogSource] = useState<'loading' | 'live' | 'sample' | 'unavailable'>('loading');
  const [catalogRefreshKey, setCatalogRefreshKey] = useState(0);

  // State synchronized with Supabase
  const [cookbooks, setCookbooks] = useState<Cookbook[]>([]);
  const [events, setEvents] = useState<EventSession[]>([]);
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [dietPlans, setDietPlans] = useState<DietPlan[]>([]);
  const [coachingPlans, setCoachingPlans] = useState<CoachingPlan[]>([]);
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [purchases, setPurchases] = useState<PurchaseRecord[]>([]);
  const [dietIntake,setDietIntake]=useState('');
  const [purchaseError, setPurchaseError] = useState(false);
  const [purchaseAttempt, setPurchaseAttempt] = useState(0);
  const [isPurchasesLoading, setIsPurchasesLoading] = useState<boolean>(true);

  const [savedItems, setCartItems] = useState<CartItem[]>([]);
  const catalog = new Map([
    ...cookbooks.map(cookbookToProduct), ...dietPlans.map(dietPlanToProduct),
    ...coachingPlans.map(coachingPlanToProduct), ...consultations.map(consultationToProduct),
    ...courses.map(courseToProduct),
  ].map(product => [product.kind + ':' + product.id, product]));
  const cartItems = savedItems.map(({product, quantity}) => ({
    product: catalog.get(product.kind + ':' + product.id) ?? product, quantity,
  }));

  const refreshCatalog = useCallback(() => {
    setCatalogRefreshKey((key) => key + 1);
  }, []);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string>('');

  useEffect(() => {
    let mounted = true;

    const initializeAuth = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!mounted) return;
        setUser(data.session?.user ?? null);
      } catch (err) {
        console.error('Supabase auth initialization failed:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    initializeAuth();

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (_event === 'SIGNED_OUT') {
        setRole(null);
        setActiveTab('home');
      }
      setUser(session?.user ?? null);
    });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  // Admin status. Only an `admins` table row grants access. Whitelisted emails
  // may bootstrap that row once; if RLS or the lookup fails we fail CLOSED —
  // never fall back to trusting a client-side email list.
  useEffect(() => {
    let cancelled = false;
    const setIsAdmin = (admin: boolean, failed = false) => {
      if (!cancelled) setRole(user ? { id: user.id, admin, failed } : null);
    };
    async function checkAdmin() {
      if (!user?.id || !user?.email) {
        setIsAdmin(false);
        return;
      }

      try {
        const { data, error } = await supabase
          .from('admins')
          .select('user_id')
          .eq('user_id', user.id)
          .maybeSingle();

        if (cancelled) return;
        if (error) throw error;
        if (data) {
          setIsAdmin(true);
          return;
        }

        if (isAuthorizedAdminEmail(user.email)) {
          const { error: upsertError } = await supabase
            .from('admins')
            .upsert(
              { user_id: user.id, email: user.email.toLowerCase(), role: 'admin' },
              { onConflict: 'user_id' }
            );

          if (upsertError) {
            console.error('Admin bootstrap denied:', upsertError.message);
            setIsAdmin(false, true);
            return;
          }
          setIsAdmin(true);
          return;
        }

        setIsAdmin(false);
      } catch (err) {
        console.error('Admin lookup failed:', err);
        setIsAdmin(false, true);
      }
    }

    void checkAdmin();
    return () => { cancelled = true; };
  }, [user?.id, user?.email, retryRole]);

  useEffect(() => {
    setIsCartOpen(false);
    setReceipt(null);
    setDietIntake('');
  }, [user?.id]);

  useEffect(() => {
    const target = sections.find(s => s.tab === sessionStorage.getItem('saketh_auth_return_tab'));
    if (user?.id && target) {
      sessionStorage.removeItem('saketh_auth_return_tab');
      setActiveTab(target.tab);
    }
  }, [user?.id]);

  // Bundled samples are for offline development, never a production checkout.
  const allowSamples = process.env.NODE_ENV === 'development';
  useEffect(() => {
    let cancelled = false;

    const loadCatalog = async () => {
      const reachable = await probeSupabase();
      if (cancelled) return;

      if (!reachable && !allowSamples) {
        setCatalogSource('unavailable');
        setIsCatalogLoading(false);
        return;
      }
      if (!reachable) {
        setCookbooks(COOKBOOKS_DATA);
        setEvents(EVENTS_DATA);
        setDietPlans(DIET_PLANS);
        setCoachingPlans(COACHING_PLANS);
        setConsultations(CONSULTATIONS);
        setCourses(COURSES);
        setCatalogSource('sample');
        setIsCatalogLoading(false);
        console.info(
          '[catalog] Supabase is unreachable; showing bundled sample content. ' +
            'Check NEXT_PUBLIC_SUPABASE_URL and that the project is running.'
        );
        return;
      }

      const [
        cookbooksResult,
        eventsResult,
        dietPlansResult,
        coachingPlansResult,
        consultationsResult,
        coursesResult,
      ] = await Promise.all([
        supabase.from('cookbooks').select('*'),
        supabase.from('events').select('*'),
        supabase.from('dietplans').select('*'),
        supabase.from('coaching_plans').select('*'),
        supabase.from('consultations').select('*'),
        supabase.from('courses').select('*'),
      ]);

      if (cancelled) return;

      const failures: string[] = [];

      function pick<T>(
        label: string,
        result: { data: any[] | null; error: any },
        fallback: T[],
        normalize: (row: any) => T
      ): T[] {
        if (result.error) {
          failures.push(label);
          return allowSamples ? fallback : [];
        }
        return (result.data ?? []).map(normalize);
      }

      setCookbooks(pick('cookbooks', cookbooksResult, COOKBOOKS_DATA, normalizeCookbook));
      setEvents(pick('events', eventsResult, EVENTS_DATA, normalizeEvent));
      setDietPlans(pick('diet plans', dietPlansResult, DIET_PLANS, (row) => row as DietPlan));
      setCoachingPlans(pick('coaching plans', coachingPlansResult, COACHING_PLANS, (row) => row as CoachingPlan));
      setConsultations(pick('consultations', consultationsResult, CONSULTATIONS, (row) => row as Consultation));
      setCourses(pick('courses', coursesResult, COURSES, (row) => row as Course));

      setIsCatalogLoading(false);

      if (failures.length > 0) {
        setCatalogSource(allowSamples ? 'sample' : 'unavailable');
        console.info(`[catalog] Live data unavailable for ${failures.join(', ')}.`);
      } else {
        setCatalogSource('live');
      }
    };

    void loadCatalog();

    return () => {
      cancelled = true;
    };
  }, [catalogRefreshKey]);

  // Live catalog updates. Only open a socket when the backend actually
  // answered — sample-data mode has nothing to subscribe to.
  useEffect(() => {
    if (catalogSource !== 'live') return;

    const cookbooksChannel = supabase
      .channel('realtime-cookbooks')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cookbooks' }, (payload) => {
        applyRealtimeUpdate(payload, setCookbooks, normalizeCookbook);
      })
      .subscribe();

    const eventsChannel = supabase
      .channel('realtime-events')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, (payload) => {
        applyRealtimeUpdate(payload, setEvents, normalizeEvent);
      })
      .subscribe();

    const dietPlansChannel = supabase
      .channel('realtime-dietplans')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dietplans' }, (payload) => {
        applyRealtimeUpdate(payload, setDietPlans);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(cookbooksChannel);
      supabase.removeChannel(eventsChannel);
      supabase.removeChannel(dietPlansChannel);
    };
  }, [catalogSource]);

  // Admin-only subscriber list, also gated on a reachable backend.
  useEffect(() => {
    if (!isAdmin || catalogSource !== 'live') {
      setSubscribers([]);
      return;
    }

    let cancelled = false;

    const fetchSubscribers = async () => {
      const { data, error } = await supabase.from('subscribers').select('*');
      if (cancelled) return;
      if (error) {
        console.info('[admin] Subscriber list unavailable; check Supabase configuration.');
        return;
      }
      setSubscribers((data ?? []) as Subscriber[]);
    };

    void fetchSubscribers();

    const subscribersChannel = supabase
      .channel('realtime-subscribers')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'subscribers' }, (payload) => {
        applyRealtimeUpdate(payload, setSubscribers);
      })
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(subscribersChannel);
    };
  }, [isAdmin, catalogSource, catalogRefreshKey]);

  // Load the cart scoped to the current account.
  useEffect(() => {
    const key = cartStorageKey(user?.id);
    try {
      const guest = normalizeCartItems(JSON.parse(sessionStorage.getItem(cartStorageKey()) || '[]'));
      const account = user?.id ? normalizeCartItems(JSON.parse(localStorage.getItem(key) || '[]')) : [];
      const restored = mergeCart(account, guest);
      setCartItems(restored);
      if (user?.id && guest.length) {
        localStorage.setItem(key, JSON.stringify(restored));
        sessionStorage.removeItem(cartStorageKey());
        setIsCartOpen(true);
      }
    } catch (e) {
      console.error('Failed to parse cart items:', e);
      setCartItems([]);
    }
  }, [user?.id]);

  // Load purchases from the server (single source of truth).
  const refreshPurchases = useCallback(async (signal?: AbortSignal) => {
    if (!user?.id) {
      setPurchases([]);
      return;
    }

    let query = supabase.from('purchases').select('*');
    if (!isAdmin) query = query.eq('user_id', user.id);
    query = query.order('purchased_at', { ascending: false });

    if (signal) query = query.abortSignal(signal);
    const { data, error } = await query;
    if (signal?.aborted) return;
    if (error) {
      console.error('Purchases fetch failed:', error);
      throw new Error('Could not load your library. Please refresh or contact support; do not pay again.');
    }
    const loaded = (data ?? []).map(normalizePurchase);
    setPurchaseError(false);
    setPurchases(loaded);
    return loaded;
  }, [user?.id, isAdmin]);

  useEffect(() => {
    setPurchases([]);
    setPurchaseError(false);
    if (!user?.id) {
      setIsPurchasesLoading(false);
      return;
    }

    if (checkingRole) return;
    const controller = new AbortController();
    setIsPurchasesLoading(true);
    void refreshPurchases(controller.signal)
      .catch(() => { if (!controller.signal.aborted) setPurchaseError(true); })
      .finally(() => { if (!controller.signal.aborted) setIsPurchasesLoading(false); });

    const purchasesChannel = supabase
      .channel('realtime-purchases')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'purchases' }, (payload) => {
        const row = payload.new as Record<string, unknown>;
        if (isAdmin || row.user_id === user.id) {
          setPurchases((prev) => [normalizePurchase(row), ...prev.filter((purchase) => purchase.id !== row.id)]);
        }
      })
      .subscribe();

    return () => {
      controller.abort();
      supabase.removeChannel(purchasesChannel);
    };
  }, [user?.id, isAdmin, checkingRole, refreshPurchases, purchaseAttempt]);

  const handleSaveCart = (updatedCart: CartItem[]) => {
    setCartItems(updatedCart);
    try {
      (user?.id ? localStorage : sessionStorage).setItem(cartStorageKey(user?.id), JSON.stringify(updatedCart));
    } catch {
      toast('Allow browser storage to keep your cart through sign-in.', 'warning');
    }
  };

  const handleAddToCart = (product: PurchasableProduct) => {
    if (product.kind === 'cookbook' && purchases.some(row =>
      row.cookbook_id === product.id && row.status === 'paid' && row.user_id === user?.id)) {
      toast('You already own this cookbook. Open it in My Library.', 'info');
      setActiveTab('library');
      return;
    }
    handleSaveCart(mergeCart(cartItems, [{product, quantity: 1}]));
    setIsCartOpen(true);
  };

  const handleUpdateQuantity = (kind: string, id: string, delta: number) => {
    const updatedCart = cartItems
      .map((item) => {
        if (item.product.kind === kind && item.product.id === id) {
          return { ...item, quantity: item.quantity + delta };
        }
        return item;
      })
      .filter((item) => item.quantity > 0);

    handleSaveCart(updatedCart);
  };

  const handleRemoveItem = (kind: string, id: string) => {
    const updatedCart = cartItems.filter(
      (item) => !(item.product.kind === kind && item.product.id === id)
    );
    handleSaveCart(updatedCart);
  };

  const handleClearCart = () => {
    handleSaveCart([]);
  };

  const handlePurchaseComplete = async (payload: PurchasePayload) => {
    if (!user?.id || !payload.recorded || payload.items.length === 0) {
      throw new Error('Your purchase could not be confirmed in the library. Contact support; do not pay again.');
    }

    const loaded = await refreshPurchases();
    const allRecorded = payload.items.every((item) => loaded?.some((purchase) =>
      purchase.user_id === user.id && (purchase.product_id ?? purchase.cookbook_id) === item.id &&
      (purchase.product_kind ?? 'cookbook') === item.kind &&
      purchase.razorpay_order_id === payload.orderId && purchase.status === 'paid'
    ));
    if (!allRecorded) {
      throw new Error('Payment received, but your library has not loaded yet. Refresh or contact support; do not pay again.');
    }
    const diet=loaded?.find(p=>p.user_id===user.id&&p.razorpay_order_id===payload.orderId&&p.product_kind==='diet'&&p.status==='paid');
    if(diet){
      handleClearCart();
      setIsCartOpen(false);
      setDietIntake(diet.id);
      setActiveTab('library');
    }
    toast('Payment confirmed. Your items are now in your library.', 'success');
  };

  const handleSubscribe = async (email: string) => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) return false;

    try {
      // Case-insensitive existence check so "A@b.com" and "a@b.com" match.
      const { data: existing } = await supabase
        .from('subscribers')
        .select('id')
        .ilike('email', normalizedEmail)
        .maybeSingle();

      if (existing) {
        toast("You're already subscribed.", 'info');
        return true;
      }

      const { error } = await supabase.from('subscribers').insert({
        id: `sub-${Date.now()}`,
        email: normalizedEmail,
        date: new Date().toISOString().split('T')[0],
        status: 'Active',
      });

      if (error) {
        // Race-safe fallback: unique constraint means another request won.
        if (error.code === '23505') {
          toast("You're already subscribed.", 'info');
          return true;
        }
        throw error;
      }

      toast('Subscribed! Welcome to the collective.', 'success');
      return true;
    } catch (err) {
      console.error('Subscription failed:', err);
      toast('Subscription failed. Please try again.', 'error');
      return false;
    }
  };

  const handleLogin = async () => {
    if (isSigningIn) return;

    setAuthError('');
    setIsSigningIn(true);

    try {
      const siteUrl = loginRedirect(window.location.origin);
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: siteUrl,
          queryParams: {
            prompt: 'select_account',
          },
        },
      });

      if (error) throw error;
    } catch (err: any) {
      console.error('Google sign-in failed:', err);
      const message = err?.message || 'Google sign-in failed. Please try again.';
      setAuthError(message);
      toast(message, 'error');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error('Sign out failed:', error);
      toast('Sign out failed. Please try again.', 'error');
    } else {
      setActiveTab('home');
    }
  };

  // Auto-dismiss the auth banner instead of leaving it stuck on screen.
  useEffect(() => {
    if (!authError) return;
    const timer = window.setTimeout(() => setAuthError(''), 6000);
    return () => window.clearTimeout(timer);
  }, [authError]);

  const cartCount = cartItems.reduce((acc, item) => acc + item.quantity, 0);
  if (loading || checkingRole) {
    return <AppSkeleton/>;
  }

  if (user && role?.failed) {
    return (
      <main className="grid min-h-dvh place-items-center bg-[#080808] px-5 text-white">
        <div className="max-w-sm rounded-xl border border-white/15 bg-[#141414] p-7">
          <BrandMark size={44} />
          <h1 className="mt-5 font-serif text-3xl">Couldn’t verify your access</h1>
          <p className="my-4 text-sm text-white/70">Check your connection and try again, or sign out to switch accounts.</p>
          <button className="rounded-lg bg-orange-300 px-4 py-3 text-black" onClick={() => {
            setRole(null);
            setRetryRole(value => value + 1);
          }}>Try again</button>
          <button className="ml-3 px-4 py-3" onClick={handleLogout}>Sign out</button>
        </div>
      </main>
    );
  }

  const previewNotice = () => toast('This action is unavailable in the read-only preview.', 'info');
  const visitor = isAdmin ? null : user;
  const owned = new Set(purchases.flatMap(row => {
    const id = row.cookbook_id || row.product_id;
    return visitor && row.user_id === visitor.id && row.status === 'paid' && row.product_kind === 'cookbook' && id
      ? [id, ...(BUNDLE_CONTENTS[id] ?? [])] : [];
  }));
  const login = isAdmin ? previewNotice : handleLogin;
  const add = isAdmin ? previewNotice : handleAddToCart;
  const subscribe = isAdmin ? async () => { previewNotice(); return false; } : handleSubscribe;
  const renderPage = (page: ActiveTab, navigate: (tab: ActiveTab) => void) => (
    <>
      <FestivalCelebration />
      <main id="main-content" className={sections.some(section => section.tab === page) ? 'account-pages flex-grow scroll-mt-24' : 'flex-grow scroll-mt-24'}>
        {page === 'home' && (
          <HomeView
            onNavigate={navigate}
            cookbooks={cookbooks}
            owned={owned}
            onLibrary={() => navigate('library')}
            onAddToCart={add}
            isLoading={isCatalogLoading}
          />
        )}
        {page === 'about' && (
          <StoryView onNavigate={navigate} />
        )}
        {page === 'calculator' && <HealthCalculator />}
        {page === 'testimonials' && <TestimonialsView onNavigate={navigate} />}
        {page === 'confirmation' && <ConsultationConfirmation booking={receipt} navigate={navigate} signedIn={Boolean(visitor)}/>}
        {page === 'training' && (
          <ConsultationView
            onNavigate={navigate}
            dietPlans={dietPlans}
            coachingPlans={coachingPlans}
            consultations={consultations}
            courses={courses}
            onConfirmed={booking=>{
              try { sessionStorage.setItem('fitkaizen:last-consultation',booking.id); } catch { /* Optional refresh recovery. */ }
              setReceipt(booking);
              navigate('confirmation');
            }}
            onAddToCart={add}
            userName={visitor?.user_metadata?.full_name || visitor?.email || ''}
            userEmail={visitor?.email || ''}
            isDemo={catalogSource === 'sample'}
            onPreviewBooking={isAdmin ? previewNotice : undefined}
            isCatalogLoading={isCatalogLoading}
          />
        )}
        {page === 'cookbooks' && (
          <CookbooksView
            cookbooks={cookbooks}
            owned={owned}
            onLibrary={() => navigate('library')}
            onAddToCart={add}
            onSubscribe={subscribe}
            isLoading={isCatalogLoading}
          />
        )}
        {page === 'coaching' && (
          <CoachingView
            events={events}
            dietPlans={dietPlans}
            coachingPlans={coachingPlans}
            consultations={consultations}
            courses={courses}
            isSignedIn={Boolean(visitor)}
            onLogin={login}
            onAddToCart={add}
            userName={visitor?.user_metadata?.full_name || visitor?.email || ''}
            userEmail={visitor?.email || ''}
            userId={visitor?.id}
          />
        )}
        {!isAdmin && sections.some(section => section.tab === page) && <div className="account-layout">
        <AccountNav page={page} navigate={navigate} email={visitor?.email}/>
        <div className="account-body">
        <AccountReminder email={visitor?.email} navigate={navigate}/>
        {visitor&&(page==='library'||page==='dashboard')&&<DietIntake key={visitor.id}
          purchases={purchases.filter(row=>row.user_id===visitor.id)}
          initialId={dietIntake} onClose={()=>setDietIntake('')}/>}
        {!isAdmin && page === 'support' && <Support navigate={navigate}/>}
        {!isAdmin && fitnessPages.includes(page as FitnessPage) && (visitor ?
          <Fitness key={visitor.id + page} area={page as FitnessPage} navigate={navigate}/> :
          <div className="p-12 text-center text-white"><button className="coaching-button" onClick={() => {
            sessionStorage.setItem('saketh_auth_return_tab',page); login();
          }}>Sign in with Google to continue</button></div>)}

        {!isAdmin && page === 'dashboard' && <MemberDashboard onPaid={async (order,diet)=>{
          try{
            const rows=await refreshPurchases();
            if(!diet)return;
            const plan=rows?.find(p=>p.razorpay_order_id===order&&p.product_kind==='diet'&&p.status==='paid'&&p.user_id===visitor?.id);
            if(!plan)throw Error();
            setDietIntake(plan.id);
            navigate('library');
          }catch{toast(!diet?'Refresh My library to see your purchase. Do not pay again.':'Please refresh My library to open the paid questionnaire. Do not pay again.','warning');}
        }} key={visitor?.id} userId={visitor?.id} onNavigate={navigate} onLogin={() => {
          sessionStorage.setItem('saketh_auth_return_tab', 'dashboard');
          login();
        }}/>}
        {!isAdmin && (page === 'library' || page === 'billing') && (
          visitor && purchaseError ? <div role="alert" className="mx-auto max-w-6xl p-8 text-white">
            Purchase history could not load. If you paid, please don’t pay again.
            <button className="ml-4 underline" onClick={() => setPurchaseAttempt(n => n+1)}>Retry</button>
            <button className="ml-4 underline" onClick={() => navigate('support')}>Get help</button>
          </div> : page === 'billing' ? !visitor ?
            <div className="p-12 text-center text-white"><h1 className="mb-6 text-3xl">Sign in to view billing history</h1>
              <button className="coaching-button" onClick={() => { sessionStorage.setItem('saketh_auth_return_tab', 'billing'); login(); }}>Sign in with Google</button>
            </div> : isPurchasesLoading ? <ContentSkeleton label="Loading payments"/> :
            <Billing key={visitor.id} email={visitor.email} purchases={purchases.filter(row => row.user_id === visitor.id)} navigate={navigate}/> :
            <PurchaseLibraryView key={visitor?.id}
              purchases={purchases.filter(row => row.user_id === visitor?.id && row.status === 'paid')}
              cookbooks={cookbooks} isSignedIn={Boolean(visitor)} isLoading={isPurchasesLoading}
              onLogin={() => { sessionStorage.setItem('saketh_auth_return_tab', 'library'); login(); }}
              onBrowseCookbooks={() => navigate('cookbooks')}/>
        )}
        </div></div>}
        {!isAdmin && page === 'admin' && <div className="p-32 text-center text-white">{visitor ? 'Administrator access required.' : <button className="coaching-button" onClick={login}>Administrator sign in</button>}</div>}
        {page === 'resources' && (
          <ResourcesView />
        )}
        {page === 'services' && (
          <ServicesView
            isSignedIn={Boolean(visitor)}
            onLogin={login}
            userId={visitor?.id}
            userName={visitor?.user_metadata?.full_name || visitor?.email || ''}
            userEmail={visitor?.email || ''}
          />
        )}
      </main>
      <Footer onNavigate={navigate} onSubscribe={subscribe} />
      <ScrollButton />
    </>
  );

  if (isAdmin && user) {
    return (
      <AdminWorkspace key={user.id} userId={user.id} onLogout={handleLogout} renderPreview={renderPage}>
        <AdminDashboard
          cookbooks={cookbooks}
          events={events}
          subscribers={subscribers}
          dietPlans={dietPlans}
          purchases={purchases}
          user={user}
          onCatalogChanged={refreshCatalog}
          isDemo={catalogSource !== 'live'}
        />
      </AdminWorkspace>
    );
  }

  return (
    <div id="applet-viewport-root" className="mobile-viewport min-h-dvh bg-[#080808] flex flex-col justify-between selection:bg-[#ffffff]/30 selection:text-[#d4d4d4]">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        cartCount={cartCount}
        onOpenCart={() => setIsCartOpen(true)}
        user={user}
        onLogin={handleLogin}
        onLogout={handleLogout}
        isAdmin={isAdmin}
      />

      {authError && (
        <div className="fixed left-4 right-4 top-24 z-[120] border border-white/25 bg-[#111111]/95 px-4 py-3 text-sm text-white shadow-xl backdrop-blur-md md:left-auto md:right-8 md:top-28 md:max-w-sm">
          {authError}
        </div>
      )}

      {catalogSource === 'unavailable' && (
        <div role="status" className="fixed bottom-5 left-4 z-[85] max-w-[70vw] rounded-xl bg-neutral-900 p-4 text-sm text-white">
          Some catalog items are unavailable. <button className="underline" onClick={refreshCatalog}>Retry</button>
        </div>
      )}
      <DailyCheckin userId={user?.id} />

      {renderPage(activeTab, setActiveTab)}

      <CartDrawer
        key={user?.id || 'guest'}
        onRefreshCatalog={refreshCatalog}
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cartItems={cartItems}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onClearCart={handleClearCart}
        isSignedIn={Boolean(user)}
        userName={user?.user_metadata?.full_name || user?.email || ''}
        userEmail={user?.email || ''}
        onLogin={handleLogin}
        onPurchaseComplete={handlePurchaseComplete}
        onOpenLibrary={() => setActiveTab('library')}
      />
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <SiteContentProvider>
        <AppContent />
      </SiteContentProvider>
    </ToastProvider>
  );
}
