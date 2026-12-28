'use client';

import { useEffect, useRef, useState } from 'react';
import { Renewal } from './Fitness';
import { Dumbbell, Utensils, ChartLine, MessageCircle, BadgeCheck, Ticket, BookOpen, CalendarDays, ChevronDown, CircleUserRound, LifeBuoy, Mail, Printer, ReceiptText } from 'lucide-react';
import type { ActiveTab, PurchaseRecord } from '../types';
import { memberRequest } from '../lib/memberApi';
import { storePayments, type PaymentRecord } from '../lib/billing';
import { useSiteContent } from './SiteContentProvider';

export const sections = [
  { tab: 'library', label: 'My Library', Icon: BookOpen },
  { tab: 'billing', label: 'Billing history', Icon: ReceiptText },
  { tab: 'dashboard', label: 'My training', Icon: CalendarDays },
  { tab: 'workouts', label: 'Workouts', Icon: Dumbbell },
  { tab: 'nutrition', label: 'Nutrition', Icon: Utensils },
  { tab: 'reports', label: 'Progress', Icon: ChartLine },
  { tab: 'membership', label: 'Membership', Icon: BadgeCheck },
  { tab: 'messages', label: 'Messages', Icon: MessageCircle },
  { tab: 'tickets', label: 'My tickets', Icon: Ticket },
  { tab: 'support', label: 'Help & support', Icon: LifeBuoy },
] as const;

type Navigate = (tab: ActiveTab) => void;

export function AccountMenu({ navigate, logout }: { navigate: Navigate; logout: () => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);
  return <div ref={root} className="relative" onKeyDown={e => {
    if (e.key === 'Escape') { setOpen(false); root.current?.querySelector('button')?.focus(); }
  }} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
    <button aria-expanded={open} onClick={() => setOpen(!open)} className="flex h-10 items-center gap-1.5 rounded-full border border-white/20 px-3 text-xs font-semibold text-white">
      <CircleUserRound size={16} className="hidden sm:block"/>Account<ChevronDown size={14}/>
    </button>
    {open && <nav aria-label="Account shortcuts" className="absolute -right-16 top-12 max-h-[72dvh] overflow-y-auto w-56 rounded-2xl border border-white/15 bg-[#151515] p-2 shadow-xl sm:right-0">
      {sections.map(({tab,label,Icon}) => <button key={tab} onClick={() => { setOpen(false); navigate(tab); }}
        className="flex w-full items-center gap-3 rounded-xl p-3 text-sm text-white hover:bg-white/10"><Icon size={17} color="#ff804c"/>{label}</button>)}
    <button className="w-full border-t border-white/15 p-3 text-left text-sm text-white/70" onClick={() => { setOpen(false); logout(); }}>Sign out</button>
    </nav>}
  </div>;
}

export function AccountNav({ page, navigate, email }: { page: ActiveTab; navigate: Navigate; email?: string }) {
  const [size,setSize] = useState('standard');
  useEffect(()=>{
    try {
      const saved = localStorage.getItem('fitkaizen:account-size');
      if (saved === 'large' || saved === 'extra') setSize(saved);
    } catch { /* Storage may be unavailable in private browsing. */ }
  },[]);
  return <div data-account-size={size} className="mx-auto max-w-6xl px-5 pt-24 md:px-8 md:pt-28">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <span className="text-xs font-bold uppercase tracking-[.2em] text-[#ff804c]">My account</span>
      <span className="min-w-0 break-words text-sm text-white/85">{email}</span>
      <label className="flex items-center gap-2 text-sm text-white">Text size
        <select className="rounded-lg border border-white/40 bg-neutral-900 px-3" value={size}
          onChange={event=>{
            setSize(event.target.value);
            try { localStorage.setItem('fitkaizen:account-size',event.target.value); } catch { /* Keep this session's choice. */ }
          }}>
          <option value="standard">Standard</option>
          <option value="large">Large</option>
          <option value="extra">Extra large</option>
        </select>
      </label>
    </div>
    <nav aria-label="My account" className="grid grid-cols-2 gap-1 rounded-2xl border border-white/10 bg-white/5 p-1.5 sm:grid-cols-5">
      {sections.map(({tab,label,Icon}) => <button key={tab} onClick={() => { navigate(tab); window.scrollTo(0,0); }}
        aria-current={page === tab ? 'page' : undefined}
        className="flex min-h-12 items-center justify-center gap-2 rounded-xl text-xs font-semibold text-white/75 hover:bg-white/10 aria-[current=page]:bg-white aria-[current=page]:text-black md:text-sm">
        <Icon size={16}/>{label}</button>)}
    </nav>
    {email && <Renewal key={email} navigate={navigate}/>}
  </div>;
}

function emailLink(email: string, subject: string, reference = '') {
  return 'mailto:' + email + '?subject=' + encodeURIComponent('Fit Kaizen — ' + subject) +
    '&body=' + encodeURIComponent('Hello Fit Kaizen,\n\n' + reference + '\nI need help with ');
}

export function Support({ navigate }: { navigate: Navigate }) {
  const { content: { contact } } = useSiteContent();
  const topics = [
    ['Where are my books?', 'Sign in with the same Google account you used at checkout. Open My Library and select Read Book. For a bundle, select the individual title.', 'library', 'Open My Library'],
    ['I paid but my purchase is missing', 'Check your billing history and refresh your library. If your bank shows a debit, avoid paying again. Email support with the payment reference and purchase date.', 'billing', 'Check payments'],
    ['How do I change a consultation?', 'Check My training for your session and meeting link. For a change or cancellation, email us with the booking date and coach name.', 'dashboard', 'View sessions'],
    ['How do I track my progress?', 'Once your coach activates your plan, open My training to log daily weight and add a monthly progress photo.', 'dashboard', 'Open My training'],
  ] as const;
  return <section className="mx-auto max-w-6xl px-5 py-10 text-white md:px-8">
    <h1 className="mb-7 font-serif text-4xl">Help &amp; support</h1>
    <div className="grid items-start gap-6 md:grid-cols-[1.5fr_1fr]">
      <div>{topics.map(([question,answer,tab,label]) => <details key={question} className="border-b border-white/15 py-5 first:pt-1">
        <summary className="cursor-pointer font-semibold">{question}</summary>
        <p className="my-3 text-sm leading-6 text-white/70">{answer}</p>
        <button onClick={() => navigate(tab)} className="text-sm font-semibold text-[#ff804c]">{label} →</button>
      </details>)}</div>
      <aside className="rounded-2xl border border-white/10 bg-[#151515] p-6">
        <button onClick={()=>navigate('tickets')} className="mb-6 rounded-lg bg-white px-4 py-3 text-sm font-semibold text-black">Create or track a ticket →</button>
        <Mail color="#ff804c"/><h2 className="my-3 text-xl">Contact the team</h2>
        <a className="break-all text-sm underline underline-offset-4" href={emailLink(contact.email,'Account support')}>{contact.email}</a>
        <p className="mt-4 text-sm leading-6 text-white/65">For order issues, use the support link on your payment record. Never send passwords, OTPs or card details.</p>
      </aside>
    </div>
  </section>;
}

export function Billing({ purchases, navigate, email }: { purchases: PurchaseRecord[]; navigate: Navigate; email?: string }) {
  const { content: { contact } } = useSiteContent();
  const [sessions, setSessions] = useState<PaymentRecord[]>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [filter, setFilter] = useState('All');
  useEffect(() => {
    const controller = new AbortController();
    setError(false);
    memberRequest<{ payments: PaymentRecord[] }>('/api/member/billing', { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setSessions(data.payments); })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [attempt]);
  const orders = [...storePayments(purchases), ...(sessions ?? [])]
    .filter(p => filter === 'All' || filter === p.category)
    .sort((a,b) => Date.parse(b.date) - Date.parse(a.date));
  return <section className="mx-auto max-w-6xl px-5 py-10 text-white md:px-8">
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <h1 className="font-serif text-4xl">Billing history</h1>
      <select aria-label="Filter payments" className="rounded-lg border border-white/25 bg-[#181818] p-3 text-sm" value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="All">All payments</option><option value="Store">Store</option><option value="Consultation">Consultations</option>
      </select>
    </div>
    {error ? <p role="alert">Consultation payments could not load. <button className="underline" onClick={() => setAttempt(n => n+1)}>Retry</button></p>
      : !sessions && <p role="status">Checking consultation payments…</p>}
    {sessions && !orders.length && <p className="rounded-xl border border-white/10 p-6">No payments found for this selection.</p>}
    {orders.map(p => <details key={p.category+p.order} className="mb-3 rounded-2xl border border-white/10 bg-[#121212] p-5">
      <summary className="flex cursor-pointer items-center gap-3">
        <span className="min-w-0 flex-1"><span className="block text-xs text-white/65">{p.category} · {new Date(p.date).toLocaleDateString('en-IN',{dateStyle:'medium',timeZone:'Asia/Kolkata'})}</span>
          <span className="mt-2 block break-words font-semibold">{p.items[0]}{p.items.length > 1 && ' + ' + (p.items.length-1) + ' more'}</span></span>
        <span className="text-right font-semibold">{p.amount == null ? '—' : new Intl.NumberFormat('en-IN',{style:'currency',currency:p.currency}).format(p.amount)}
          <span className="mt-1 block text-xs capitalize text-[#ff995e]" data-state={p.status}>{p.status.replaceAll('_',' ')}</span></span><ChevronDown size={16}/>
      </summary>
      <div className="mt-5 space-y-2 break-words border-t border-white/15 pt-5 text-sm text-white/75">
        <h2 className="text-lg text-white">Fit Kaizen · Payment record</h2><p>{email}</p>
        {p.items.map((item,i) => <p key={i}>{item}</p>)}
        <p className="text-xs">Account activity only. This is not a tax invoice or proof of bank settlement.</p>
        <p>Order reference · {p.order}</p>{p.payment && <p>Payment reference · {p.payment}</p>}
        <div className="flex flex-wrap gap-5 pt-4 font-semibold text-[#ff8955] print:hidden">
          <button onClick={() => navigate(p.category === 'Store' ? 'library' : 'dashboard')}>{p.category === 'Store' ? 'My Library' : 'My training'}</button>
          <button className="flex items-center gap-2" onClick={e => {
            const record = e.currentTarget.closest('details')!;
            record.setAttribute('data-print-payment','');
            try { window.print(); } finally { record.removeAttribute('data-print-payment'); }
          }}><Printer size={15}/>Print / Save PDF</button>
          <a href={emailLink(contact.email,'Payment support','Order reference: ' + p.order)}>Get help</a>
        </div>
      </div>
    </details>)}
  </section>;
}
