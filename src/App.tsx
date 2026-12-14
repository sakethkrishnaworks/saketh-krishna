'use client';

import { useState, useEffect, useCallback } from 'react';
import MemberDashboard from './components/MemberDashboard';
import DailyCheckin from './components/DailyCheckin';
import Header from './components/Header';
import HomeView from './components/HomeView';
import CookbooksView from './components/CookbooksView';
import CoachingView from './components/CoachingView';
import ResourcesView from './components/ResourcesView';
import ServicesView from './components/ServicesView';
import AdminDashboard from './components/AdminDashboard';
import StoryView from './components/StoryView';
import ClientsView from './components/ClientsView';
import ConsultationView from './components/ConsultationView';
import Footer from './components/Footer';
import CartDrawer from './components/CartDrawer';
import PurchaseLibraryView from './components/PurchaseLibraryView';
import { ToastProvider, useToast } from './components/ToastProvider';
import { SiteContentProvider } from './components/SiteContentProvider';
import BrandMark from './components/BrandMark';
import { ActiveTab, CartItem, CoachingPlan, Consultation, Cookbook, Course, EventSession, Subscriber, DietPlan, PurchaseRecord, PurchasePayload, PurchasableProduct } from './types';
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
import { normalizeCartItems } from './lib/products';
import { User } from '@supabase/supabase-js';

function cartStorageKey(userId?: string | null): string {
  // Carts are scoped per account so a shared browser can't leak items between
  // two signed-in users. Anonymous browsing keeps the shared guest cart.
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

  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [isCatalogLoading, setIsCatalogLoading] = useState<boolean>(true);
  const [catalogSource, setCatalogSource] = useState<'loading' | 'live' | 'sample'>('loading');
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
  const [isPurchasesLoading, setIsPurchasesLoading] = useState<boolean>(true);

  const [cartItems, setCartItems] = useState<CartItem[]>([]);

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
            setIsAdmin(false);
            return;
          }
          setIsAdmin(true);
          return;
        }

        setIsAdmin(false);
      } catch (err) {
        console.error('Admin lookup failed:', err);
        setIsAdmin(false);
      }
    }

    void checkAdmin();
  }, [user]);

  useEffect(() => {
    if (user?.id && sessionStorage.getItem('saketh_auth_return_tab') === 'dashboard') {
      sessionStorage.removeItem('saketh_auth_return_tab');
      setActiveTab('dashboard');
    }
  }, [user?.id]);

  // Sync catalog state with Supabase. The storefront must still render when the
  // backend is unreachable (stale project URL, offline preview, paused project),
  // so one failed probe falls back to the bundled sample catalog instead of
  // firing six failing queries and leaving every list empty.
  useEffect(() => {
    let cancelled = false;

    const loadCatalog = async () => {
      const reachable = await probeSupabase();
      if (cancelled) return;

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
          return fallback;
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
        setCatalogSource('sample');
        console.info(`[catalog] Live data unavailable for ${failures.join(', ')}; using bundled sample content.`);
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
      const savedCart = localStorage.getItem(key);
      setCartItems(savedCart ? normalizeCartItems(JSON.parse(savedCart)) : []);
    } catch (e) {
      console.error('Failed to parse cart items:', e);
      setCartItems([]);
    }
  }, [user?.id]);

  // Load purchases from the server (single source of truth).
  const refreshPurchases = useCallback(async () => {
    if (!user?.id) {
      setPurchases([]);
      return;
    }

    let query = supabase.from('purchases').select('*');
    if (!isAdmin) query = query.eq('user_id', user.id);
    query = query.order('purchased_at', { ascending: false });

    const { data, error } = await query;
    if (error) {
      console.error('Purchases fetch failed:', error);
      throw new Error('Could not load your library. Please refresh or contact support; do not pay again.');
    }
    const loaded = (data ?? []).map(normalizePurchase);
    setPurchases(loaded);
    return loaded;
  }, [user?.id, isAdmin]);

  useEffect(() => {
    setPurchases([]);
    if (!user?.id) {
      setIsPurchasesLoading(false);
      return;
    }

    setIsPurchasesLoading(true);
    void refreshPurchases()
      .catch(() => toast('Could not load your library. Please refresh or contact support.', 'error'))
      .finally(() => setIsPurchasesLoading(false));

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
      supabase.removeChannel(purchasesChannel);
    };
  }, [user?.id, isAdmin, refreshPurchases]);

  const handleSaveCart = (updatedCart: CartItem[]) => {
    setCartItems(updatedCart);
    localStorage.setItem(cartStorageKey(user?.id), JSON.stringify(updatedCart));
  };

  const handleAddToCart = (product: PurchasableProduct) => {
    if (!user) {
      handleLogin();
      return;
    }

    const existingIndex = cartItems.findIndex(
      (item) => item.product.kind === product.kind && item.product.id === product.id
    );
    let updatedCart: CartItem[];

    if (existingIndex > -1) {
      // Immutable update — never mutate the existing state object.
      updatedCart = cartItems.map((item, index) =>
        index === existingIndex ? { ...item, quantity: item.quantity + 1 } : item
      );
    } else {
      updatedCart = [...cartItems, { product, quantity: 1 }];
    }

    handleSaveCart(updatedCart);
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
      const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || window.location.origin;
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
  const isAdminView = activeTab === 'admin';

  return (
    <div
      id="applet-viewport-root"
      className={
        isAdminView
          ? 'admin-viewport min-h-dvh bg-[#080808] flex flex-col selection:bg-[#ffffff]/30 selection:text-[#d4d4d4]'
          : 'mobile-viewport min-h-dvh bg-[#080808] flex flex-col justify-between selection:bg-[#ffffff]/30 selection:text-[#d4d4d4]'
      }
    >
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

      <DailyCheckin userId={user?.id} />

      <main id="main-content" className="flex-grow scroll-mt-24">
        {activeTab === 'home' && (
          <HomeView
            onNavigate={setActiveTab}
            cookbooks={cookbooks}
            onAddToCart={handleAddToCart}
            isLoading={isCatalogLoading}
          />
        )}
        {activeTab === 'about' && (
          <StoryView onNavigate={setActiveTab} />
        )}
        {activeTab === 'clients' && (
          <ClientsView onNavigate={setActiveTab} />
        )}
        {activeTab === 'training' && (
          <ConsultationView
            onNavigate={setActiveTab}
            dietPlans={dietPlans}
            coachingPlans={coachingPlans}
            consultations={consultations}
            courses={courses}
            isSignedIn={Boolean(user)}
            onLogin={handleLogin}
            onAddToCart={handleAddToCart}
            userName={user?.user_metadata?.full_name || user?.email || ''}
            userEmail={user?.email || ''}
            isDemo={catalogSource !== 'live'}
            isCatalogLoading={isCatalogLoading}
          />
        )}
        {activeTab === 'cookbooks' && (
          <CookbooksView
            cookbooks={cookbooks}
            onAddToCart={handleAddToCart}
            onSubscribe={handleSubscribe}
            isSignedIn={Boolean(user)}
            onLogin={handleLogin}
            isLoading={isCatalogLoading}
          />
        )}
        {activeTab === 'coaching' && (
          <CoachingView
            events={events}
            dietPlans={dietPlans}
            coachingPlans={coachingPlans}
            consultations={consultations}
            courses={courses}
            isSignedIn={Boolean(user)}
            onLogin={handleLogin}
            onAddToCart={handleAddToCart}
            userName={user?.user_metadata?.full_name || user?.email || ''}
            userEmail={user?.email || ''}
            userId={user?.id}
          />
        )}
        {activeTab === 'dashboard' && (
          <MemberDashboard userId={user?.id} onNavigate={setActiveTab} onLogin={() => {
            sessionStorage.setItem('saketh_auth_return_tab', 'dashboard');
            void handleLogin();
          }} />
        )}
        {activeTab === 'library' && (
          <PurchaseLibraryView
            purchases={purchases}
            cookbooks={cookbooks}
            isSignedIn={Boolean(user)}
            isLoading={isPurchasesLoading}
            onLogin={handleLogin}
            onBrowseCookbooks={() => setActiveTab('cookbooks')}
          />
        )}
        {activeTab === 'resources' && (
          <ResourcesView />
        )}
        {activeTab === 'services' && (
          <ServicesView
            isSignedIn={Boolean(user)}
            onLogin={handleLogin}
            userId={user?.id}
            userName={user?.user_metadata?.full_name || user?.email || ''}
            userEmail={user?.email || ''}
          />
        )}
        {isAdminView &&
          (isAdmin ? (
            <AdminDashboard
              cookbooks={cookbooks}
              events={events}
              subscribers={subscribers}
              dietPlans={dietPlans}
              purchases={purchases}
              user={user}
              onNavigate={setActiveTab}
              onLogout={handleLogout}
              onCatalogChanged={refreshCatalog}
              isDemo={catalogSource !== 'live'}
            />
          ) : (
            <div className="min-h-screen flex items-center justify-center p-6 text-center bg-[#080808]">
              <div className="space-y-6 max-w-md animate-in fade-in slide-in-from-bottom-4 duration-1000">
                <div className="relative mx-auto mb-8 h-24 w-24">
                  <BrandMark size={96} priority />
                  {loading && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full border-2 border-white/15 border-t-white animate-spin"
                    />
                  )}
                </div>
                <h2 className="font-serif text-3xl tracking-tight text-white">Privileged Access</h2>
                <p className="font-sans text-xs text-[#d4d4d4]/60 leading-relaxed tracking-wider uppercase">
                  The management ledger is restricted to authorized personnel. Please authenticate using the Strategic Identity platform.
                </p>
                <button
                  onClick={handleLogin}
                  disabled={loading}
                  className="w-full bg-[#ffffff] text-[#080808] px-8 py-4 rounded font-bold tracking-widest uppercase text-[10px] hover:bg-[#d4d4d4] transition-all transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
                >
                  {loading ? 'AUTHENTICATING...' : 'SIGN IN WITH GOOGLE'}
                </button>
              </div>
            </div>
          ))}
      </main>

      {!isAdminView && (
        <Footer onNavigate={setActiveTab} onSubscribe={handleSubscribe} />
      )}

      <CartDrawer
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
