'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Shield,
  ShoppingBag,
  X,
} from 'lucide-react';
import { ActiveTab } from '../types';
import { User as SupabaseUser } from '@supabase/supabase-js';
import { useSiteContent } from './SiteContentProvider';
import { AccountMenu, shortcuts } from './Account';
import BrandMark from './BrandMark';

interface HeaderProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  cartCount: number;
  onOpenCart: () => void;
  user: SupabaseUser | null | undefined;
  onLogin: () => void;
  onLogout: () => void;
  isAdmin: boolean;
}

function isActive(activeTab: ActiveTab, tab: ActiveTab) {
  return activeTab === tab;
}

export default function Header({
  activeTab,
  setActiveTab,
  cartCount,
  onOpenCart,
  user,
  onLogin,
  onLogout,
  isAdmin,
}: HeaderProps) {
  const { content } = useSiteContent();
  const copy = content.pages.Header;
  const NAV_ITEMS: Array<{ label: string; tab: ActiveTab }> = [
    { label: copy.home, tab: 'home' },
    { label: copy.cookbooks, tab: 'cookbooks' },
    { label: copy.testimonials, tab: 'testimonials' },
    { label: copy.calculator, tab: 'calculator' },
  ];
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const dashboardPrompt = useRef<HTMLDialogElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const wasMenuOpen = useRef(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close the mobile menu whenever the page changes.
  useEffect(() => {
    setMenuOpen(false);
  }, [activeTab]);

  // Prevent the page behind the full-screen menu from scrolling.
  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  // Escape closes the menu, and focus returns to the toggle that opened it.
  useEffect(() => {
    if (!menuOpen) {
      if (wasMenuOpen.current) {
        wasMenuOpen.current = false;
        menuButtonRef.current?.focus({preventScroll:true});
      }
      return;
    }

    wasMenuOpen.current = true;
    const firstLink = mobileMenuRef.current?.querySelector<HTMLButtonElement>('button');
    firstLink?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const navigate = (tab: ActiveTab) => {
    setMenuOpen(false);
    if (tab === 'dashboard' && !user) {
      dashboardPrompt.current?.showModal();
      return;
    }
    setActiveTab(tab);
  };

  const startCoaching = () => {
    if (location.pathname==='/coaching' && location.search) {
      history.pushState(null,'','/coaching');
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
    navigate('training');
  };

  return (
    <>
      <dialog ref={dashboardPrompt} aria-labelledby="dashboard-login-title"
        className="m-auto w-[min(92vw,26rem)] rounded-2xl border border-white/20 bg-[#151515] p-6 text-white shadow-2xl backdrop:bg-black/75">
        <div className="flex items-center justify-between">
          <LayoutDashboard className="text-orange-300"/>
          <button className="rounded-full border border-white/20 p-2" aria-label="Close sign-in prompt" onClick={()=>dashboardPrompt.current?.close()}><X size={20}/></button>
        </div>
        <h2 id="dashboard-login-title" className="mt-4 text-xl font-semibold">Sign in to your dashboard</h2>
        <p className="my-4 leading-relaxed text-zinc-300">Use your booking email to see your consultations, purchases and coaching progress.</p>
        <button className="w-full rounded-xl bg-orange-300 py-3 font-semibold text-black" onClick={()=>{
          dashboardPrompt.current?.close();
          sessionStorage.setItem('saketh_auth_return_tab','dashboard');
          onLogin();
        }}>Sign in with Google</button>
        <button className="mt-2 w-full py-3 text-sm text-white/90" onClick={()=>dashboardPrompt.current?.close()}>Continue browsing as a guest</button>
      </dialog>
      <header
        className={`fixed inset-x-0 top-0 z-[100] transition-all duration-300 ${
          scrolled || menuOpen
            ? 'border-b border-white/10 bg-[#080808]/90 backdrop-blur-xl'
            : 'border-b border-transparent bg-gradient-to-b from-[#080808] via-[#080808]/75 to-transparent'
        }`}
      >
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-2 px-3 md:h-20 md:px-8 lg:px-10">
          {/* Brand */}
          <button
            onClick={() => navigate('home')}
            className="group flex min-w-0 items-center gap-3 text-left"
            aria-label="Home" title={`${content.global.brandName} — home`}
          >
            <BrandMark
              size={44}
              priority
              alt=""
              className="transition-transform duration-300 group-hover:scale-105"
            />
            <span className="hidden min-w-0 min-[460px]:block">
              <span className="block truncate font-serif text-base font-semibold leading-none tracking-tight text-white md:text-lg">
                {content.global.brandName}
              </span>
              <span className="mt-1 hidden text-[11px] uppercase tracking-[0.13em] text-white/80 sm:block">
                {content.global.brandRole}
              </span>
            </span>
          </button>

          {/* Desktop navigation — centered floating bar */}
          <nav
            aria-label="Primary"
            className="hidden items-center rounded-full border border-white/15 bg-white/[0.045] p-1.5 shadow-[0_8px_40px_rgba(0,0,0,0.45)] backdrop-blur-xl xl:flex"
          >
            {NAV_ITEMS.map((item) => (
              <button
                key={item.tab}
                onClick={() => navigate(item.tab)}
                aria-current={isActive(activeTab, item.tab) ? 'page' : undefined}
                className={`whitespace-nowrap rounded-full px-2.5 py-2 text-[15px] 2xl:px-4 font-semibold tracking-normal transition-colors ${
                  isActive(activeTab, item.tab)
                    ? 'bg-white text-[#080808]'
                    : 'text-white/90 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              onClick={startCoaching}
              className="ml-1 inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#ff6b2c] px-5 py-2.5 text-sm font-bold tracking-normal text-[#080808] transition-colors hover:bg-[#d4d4d4]"
            >{copy.startCoaching} </button>
          </nav>

          {/* Utility actions */}
          <div className="flex flex-none items-center gap-1.5 md:gap-2">
            <button onClick={() => navigate('dashboard')} aria-label="Dashboard" title="Dashboard"
              aria-current={activeTab==='dashboard'?'page':undefined}
              className="flex h-10 items-center justify-center gap-2 rounded-full border border-white/20 px-2.5 text-sm font-semibold text-white hover:bg-white/10 aria-[current=page]:border-orange-400">
              <LayoutDashboard size={17}/><span className={user ? 'hidden sm:inline' : 'text-xs sm:text-sm'}>Dashboard</span>
            </button>
            {user && <AccountMenu navigate={navigate} logout={onLogout}/>}
            {isAdmin && (
              <button
                onClick={() => navigate('admin')}
                className="hidden h-10 w-10 items-center justify-center border border-white/15 text-white/60 transition-colors hover:border-white/40 hover:text-white sm:flex"
                title={copy.adminPanel}
                aria-label="Admin panel"
              >
                <Shield className="h-4 w-4" />
              </button>
            )}

            {!user && (
              <button
                onClick={onLogin}
                className="hidden h-10 items-center gap-2 border border-white/15 px-3.5 text-sm font-semibold text-white/90 transition-colors hover:border-white/40 hover:text-white sm:flex"
              >
                <LogIn className="h-3.5 w-3.5" />{copy.signIn} </button>
            )}

            <button
              onClick={onOpenCart}
              className={`relative flex h-10 rounded-full items-center justify-center gap-1.5 border border-white/20 text-white transition-colors hover:bg-white/10 ${user ? 'w-10' : 'px-2.5'}`}
              aria-label={`Cart${cartCount > 0 ? `, ${cartCount} items` : ''}`}
            >
              <ShoppingBag className="h-4 w-4" />
              {!user && <span className="text-xs font-semibold sm:text-sm">Cart</span>}
              {cartCount > 0 && (
                <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 font-mono text-[9px] font-bold text-[#080808]">
                  {cartCount}
                </span>
              )}
            </button>

            <button
              ref={menuButtonRef}
              onClick={() => setMenuOpen((open) => !open)}
              className="flex h-10 w-10 rounded-full items-center justify-center border border-white/15 text-white transition-colors hover:border-white/40 xl:hidden"
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile full-screen menu */}
      <div
        ref={mobileMenuRef}
        id="mobile-menu"
        className={`fixed inset-0 z-[95] flex flex-col overflow-y-auto bg-[#080808] px-6 pb-8 pt-24 transition-opacity duration-300 xl:hidden ${
          menuOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
        aria-hidden={!menuOpen}
        inert={!menuOpen}
      >
        <nav aria-label="Mobile" className="flex flex-col border-t border-white/10">
          {NAV_ITEMS.map((item, index) => (
            <button
              key={item.tab}
              onClick={() => navigate(item.tab)}
              aria-current={isActive(activeTab, item.tab) ? 'page' : undefined}
              className="group flex items-baseline justify-between border-b border-white/10 py-5 text-left"
            >
              <span className="flex items-baseline gap-4">
                <span className="font-mono text-[9px] tracking-[0.2em] text-white/35">{copy.text0}{index + 1}
                </span>
                <span
                  className={`font-serif text-3xl transition-colors ${
                    isActive(activeTab, item.tab) ? 'text-white' : 'text-white/90 group-hover:text-white'
                  }`}
                >
                  {item.label}
                </span>
              </span>
            </button>
          ))}
        </nav>

        <div className="mt-8 space-y-3">
          {shortcuts.map(({tab,label,Icon}) => <button key={tab} onClick={() => navigate(tab)} className="flex w-full items-center justify-between border border-white/15 px-5 py-3 text-sm font-semibold text-white">{label}<Icon size={16}/></button>)}
          <button
            onClick={startCoaching}
            className="flex w-full items-center justify-between bg-[#ff6b2c] px-5 py-4 text-sm font-bold text-[#080808]"
          >{copy.startCoaching} </button>

          {user ? (
            <button
              onClick={onLogout}
              className="flex w-full items-center justify-between border border-white/15 px-5 py-4 text-sm font-semibold text-white/90"
            >{copy.signOut} <LogOut className="h-4 w-4" />
            </button>
          ) : (
            <button
              onClick={onLogin}
              className="flex w-full items-center justify-between border border-white/15 px-5 py-4 text-sm font-semibold text-white/90"
            >{copy.signIn} <LogIn className="h-4 w-4" />
            </button>
          )}

          {isAdmin && (
            <button
              onClick={() => navigate('admin')}
              className="flex w-full items-center justify-between border border-white/15 px-5 py-4 text-sm font-semibold text-white/90"
            >{copy.adminPanel} <Shield className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="mt-auto flex items-end justify-between pt-10">
          <p className="max-w-[16rem] font-serif text-lg leading-snug text-white/55">{copy.unlockYourPotential} </p>
          <span className="font-serif text-sm tracking-wide text-white/35">{copy.fitKaizen} </span>
        </div>
      </div>
    </>
  );
}
