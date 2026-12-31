'use client';

import { createContext, ReactNode, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Compass, Eye, LayoutDashboard, LogOut, X } from 'lucide-react';
import { changePath } from '../lib/pages';
import AdminGuide from './AdminGuide';
import BrandMark from './BrandMark';
import type { ActiveTab } from '../types';

const previewPages = {
  home: 'Home', about: 'Our coaches', training: 'Consultation', cookbooks: 'Cookbooks',
  testimonials: 'Testimonials', coaching: 'Coaching', services: 'Services', resources: 'Resources',
};

const steps = [
  ['overview', 'Start with the overview', 'Check revenue, orders and upcoming consultations. Use Export revenue for a copy of your sales records.'],
  ['content', 'Edit your website', 'Open Site content to search page text, change photos and update the booking fee. Publish content when your changes are ready for visitors.'],
  ['cookbooks', 'Manage the catalog', 'Add cookbook covers, prices and PDFs in Cookbooks. Use Coaching plans and Services for plans, courses and sessions.'],
  ['training', 'Run consultations', 'Choose a coach in Training to publish available times, check bookings, send meeting links and record attendance.'],
  ['members', 'Support your members', 'After a consultation, activate the client in Members. Review their weight entries, monthly photos and check-ins here.'],
  ['fitness', 'Manage coaching', 'Choose a member in Coaching desk to set a schedule, targets and renewal date. Review monthly reports and reply to messages or tickets.'],
  ['preview', 'Check the published site', 'Choose Preview site to browse public pages without leaving this workspace. Return to Dashboard to continue where you left off.'],
] as const;

export const TourSection = createContext<string | null>(null);

function Tour({ storageKey, onDismiss, index, setIndex }: {
  storageKey: string;
  onDismiss: () => void;
  index: number;
  setIndex: (value: number) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [skip, setSkip] = useState(() => {
    try { return localStorage.getItem(storageKey) === 'hide'; } catch { return false; }
  });
  const step = steps[index];
  const last = index === steps.length - 1;

  useEffect(() => {
    const modal = dialog.current!;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    modal.showModal();
    return () => {
      modal.close();
      document.body.style.overflow = overflow;
    };
  }, []);

  useEffect(() => {
    if (!step) return;
    const target = document.querySelector<HTMLElement>(`[data-tour="${step[0]}"]`);
    const mobile = document.querySelector<HTMLElement>('[data-tour="sections"]');
    const visible = target?.offsetWidth ? target : mobile;
    if (!visible) return;
    visible.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    visible.classList.add('tour-focus');
    return () => visible.classList.remove('tour-focus');
  }, [step]);

  return (
    <dialog ref={dialog} className="workspace-tour" aria-labelledby="tour-title"
      onCancel={event => { event.preventDefault(); onDismiss(); }}>
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-orange-300">
          <Compass size={18} /> Dashboard tour
        </span>
        <button className="rounded-lg p-2 hover:bg-white/10" onClick={onDismiss} aria-label="Close tour"><X size={20} /></button>
      </div>
      <div aria-live="polite" aria-atomic="true">
        {step && <div className="mt-5 flex items-center gap-2">
          {steps.map(([id], i) => <span key={id} className={`h-1 flex-1 rounded-full ${i <= index ? 'bg-orange-400' : 'bg-white/15'}`} />)}
          <span className="ml-2 text-xs text-white/75">{index + 1} of {steps.length}</span>
        </div>}
        <h2 id="tour-title" className="mt-5 font-serif text-3xl leading-tight">{step ? step[1] : 'Welcome to Fit Kaizen'}</h2>
        <p className="mt-3 text-sm leading-6 text-white/75">{step ? step[2] : 'Take a quick tour of the dashboard to learn where to edit the site, manage bookings and follow member progress.'}</p>
      </div>
      <label className="mt-5 flex min-h-11 cursor-pointer items-center gap-3 text-sm">
        <input type="checkbox" className="h-4 w-4 accent-orange-400" checked={skip} onChange={event => {
          const hide = event.target.checked;
          setSkip(hide);
          try {
            if (hide) localStorage.setItem(storageKey, 'hide');
            else localStorage.removeItem(storageKey);
          } catch { /* Storage may be unavailable in private browsing. */ }
        }} />
        Don’t show again
      </label>
      <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/10 pt-5 text-sm font-semibold">
        <button className="flex min-h-11 items-center gap-2 px-2 text-white/80 hover:text-white"
          onClick={() => step ? setIndex(index - 1) : onDismiss()}>
          {step ? <><ArrowLeft size={16} /> Back</> : 'Maybe later'}
        </button>
        <button className="flex min-h-11 items-center gap-2 rounded-lg bg-orange-300 px-5 text-black hover:bg-orange-200"
          onClick={() => last ? onDismiss() : setIndex(index + 1)}>
          {last ? 'Finish' : step ? 'Next' : 'Start tour'} {last ? <Check size={16} /> : <ArrowRight size={16} />}
        </button>
      </div>
    </dialog>
  );
}

interface Props {
  userId: string;
  onLogout: () => void;
  children: ReactNode;
  renderPreview: (page: ActiveTab, navigate: (page: ActiveTab) => void) => ReactNode;
}

export default function AdminWorkspace({ userId, onLogout, children, renderPreview }: Props) {
  const storageKey = 'fitkaizen:admin-tour:' + userId;
  const [tour, setTour] = useState(() => {
    try { return localStorage.getItem(storageKey) !== 'hide'; } catch { return true; }
  });
  const [index, setIndex] = useState(-1);
  const [preview, setPreview] = useState(false);
  const [page, setPage] = useState<ActiveTab>('home');
  const position = useRef(0);
  const previousPath = useRef('/admin');
  useEffect(() => {
    const sync=()=>setPreview(location.pathname==='/admin/preview');
    sync();
    window.addEventListener('popstate',sync);
    return ()=>window.removeEventListener('popstate',sync);
  },[]);
  function navigate(next: ActiveTab) {
    if (!(next in previewPages)) return;
    setPage(next);
    window.scrollTo({top:0,behavior:'instant'});
  }
  function switchView(next: boolean) {
    if (preview === next) return;
    if (next) { position.current = window.scrollY; previousPath.current=location.pathname; }
    changePath(next ? '/admin/preview' : previousPath.current);
    setPreview(next);
    requestAnimationFrame(() => window.scrollTo({ top: next ? 0 : position.current, behavior: 'instant' }));
  }

  return (
    <div className="admin-viewport bg-[#080808] text-white">
      <header className="workspace-bar">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-1 px-2 py-3 sm:gap-3 sm:px-4 md:px-8">
          <div className="mr-auto flex items-center gap-3">
            <BrandMark size={38} priority />
            <div className="hidden sm:block"><strong className="block text-base">Fit Kaizen</strong><span className="block text-xs text-white/60">Administration</span></div>
          </div>
          <nav aria-label="Admin views" className="order-last flex w-full gap-1 rounded-xl border border-white/10 bg-white/5 p-1 md:order-none md:w-auto">
            <button aria-pressed={!preview} onClick={() => switchView(false)}><LayoutDashboard size={16} />Dashboard</button>
            <button data-tour="preview" aria-pressed={preview} onClick={() => switchView(true)}><Eye size={16} />Preview site</button>
          </nav>
          {!preview && <button onClick={() => { window.scrollTo(0, 0); setIndex(-1); setTour(true); }}><Compass size={17} />Tour</button>}
          {!preview && <AdminGuide/>}
          <button aria-label="Sign out" onClick={onLogout}><LogOut size={17} /><span className="hidden sm:inline">Sign out</span></button>
        </div>
      </header>
      <TourSection.Provider value={tour ? steps[index]?.[0] ?? null : null}>
        <div hidden={preview}>{children}</div>
      </TourSection.Provider>
      {preview && <div className="mobile-viewport">
        <div className="flex flex-wrap items-center justify-center gap-4 border-b border-white/10 bg-[#171717] p-3 text-sm">
          <label>Preview page <select className="ml-2 rounded border border-white/20 bg-black p-2" value={page}
            onChange={event => navigate(event.target.value as ActiveTab)}>
            {Object.entries(previewPages).map(([id, title]) => <option key={id} value={id}>{title}</option>)}
          </select></label>
          <span className="text-xs text-white/65">Published content · Read only</span>
        </div>
        {renderPreview(page, navigate)}
      </div>}
      {tour && <Tour index={index} setIndex={setIndex} storageKey={storageKey} onDismiss={() => setTour(false)} />}
    </div>
  );
}
