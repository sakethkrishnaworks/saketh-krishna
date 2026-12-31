'use client';

import { ContentSkeleton } from './Skeleton';
import { useEffect, useRef, useState } from 'react';
import { SupportChat } from './SupportChat';
import { Renewal } from './Fitness';
import { LayoutDashboard, LogOut, Dumbbell, Utensils, ChartLine, MessageCircle, BadgeCheck, BookOpen, ChevronDown, CircleUserRound, LifeBuoy, Mail, Printer, ReceiptText } from 'lucide-react';
import type { ActiveTab, PurchaseRecord } from '../types';
import { memberRequest } from '../lib/memberApi';
import { authedFetch } from '../lib/api';
import { hasReceipt, storePayments, type PaymentRecord } from '../lib/billing';
import { useSiteContent } from './SiteContentProvider';

export const shortcuts = [
  { tab: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { tab: 'support', label: 'Support', Icon: LifeBuoy },
] as const;

const groups = [
  {title:'Coaching', items:[
    shortcuts[0],
    {tab:'workouts', label:'Workouts', Icon:Dumbbell},
    {tab:'nutrition', label:'Nutrition', Icon:Utensils},
    {tab:'reports', label:'Progress', Icon:ChartLine},
    {tab:'membership', label:'Membership', Icon:BadgeCheck},
    {tab:'messages', label:'Messages', Icon:MessageCircle},
  ]},
  {title:'Purchases', items:[
    {tab:'library', label:'My Library', Icon:BookOpen},
    {tab:'billing', label:'Billing history', Icon:ReceiptText},
  ]},
  {title:'Help', items:[
    {tab:'support', label:'Help & support', Icon:LifeBuoy},
  ]},
] as const;

export const sections = groups.flatMap<(typeof groups)[number]['items'][number]>(group=>group.items);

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
    <button aria-label="Account" aria-expanded={open} onClick={() => setOpen(!open)} className="flex h-10 items-center gap-1.5 rounded-full border border-white/20 px-2.5 text-sm font-semibold text-white hover:bg-white/10">
      <CircleUserRound size={18}/><span className="hidden md:inline">Account</span><ChevronDown size={14} className="hidden sm:block"/>
    </button>
    {open && <nav aria-label="Account shortcuts" className="absolute -right-16 top-12 max-h-[72dvh] overflow-y-auto w-56 rounded-2xl border border-white/15 bg-[#151515] p-2 shadow-xl sm:right-0">
      {shortcuts.map(({tab,label,Icon}) => <button key={tab} onClick={() => { setOpen(false); navigate(tab); }}
        className="flex w-full items-center gap-3 rounded-xl p-3 text-sm text-white hover:bg-white/10"><Icon size={17} color="#ff804c"/>{label}</button>)}
    <button className="flex w-full items-center gap-3 border-t border-white/15 p-3 text-left text-sm text-white hover:bg-white/10" onClick={() => { setOpen(false); logout(); }}><LogOut size={17} color="#ff804c"/>Logout</button>
    </nav>}
  </div>;
}

export function AccountNav({ page, navigate, email }: { page: ActiveTab; navigate: Navigate; email?: string }) {
  const go = navigate;
  return <aside className="member-rail">
    <div className="member-id">
      <span aria-hidden="true">{email?.[0]?.toUpperCase() || 'FK'}</span>
      <div className="min-w-0"><strong>My account</strong>
        <p className="truncate text-sm text-white/75" title={email}>{email || 'Guest'}</p></div>
    </div>
    <nav aria-label="My account" className="hidden lg:block">
      {groups.map(group=><div key={group.title}>
        <h2>{group.title}</h2>
        {group.items.map(({tab,label,Icon})=><button key={tab} onClick={()=>go(tab)} aria-current={page===tab?'page':undefined}>
          <Icon size={18} className="shrink-0"/>{label}
        </button>)}
      </div>)}
    </nav>
    <div className="member-controls lg:hidden">
      <label><span className="sr-only">Account section</span>
        <select value={page} onChange={e=>go(e.target.value as ActiveTab)}>
          {groups.map(group=><optgroup key={group.title} label={group.title}>
            {group.items.map(item=><option key={item.tab} value={item.tab}>{item.label}</option>)}
          </optgroup>)}
        </select>
      </label>
    </div>
  </aside>;
}

export function AccountReminder({email,navigate}:{email?:string;navigate:Navigate}){
  return email ? <Renewal key={email} navigate={navigate}/> : null;
}

function emailLink(email: string, subject: string, reference = '') {
  return 'mailto:' + email + '?subject=' + encodeURIComponent('Fit Kaizen — ' + subject) +
    '&body=' + encodeURIComponent('Hello Fit Kaizen,\n\n' + reference + '\nI need help with ');
}

export function Support({ navigate, userId, login }: { navigate: Navigate; userId?:string; login:()=>void }) {
  const { content: { contact } } = useSiteContent();
  const topics = [
    ['Where are my books?', 'Sign in with the same Google account you used at checkout. Open My Library and select Read Book. For a bundle, select the individual title.', 'library', 'Open My Library'],
    ['I paid but my purchase is missing', 'Check your billing history and refresh your library. If your bank shows a debit, avoid paying again. Email support with the payment reference and purchase date.', 'billing', 'Check payments'],
    ['How do I change a consultation?', 'Check My training for your session and meeting link. For a change or cancellation, email us with the booking date and coach name.', 'dashboard', 'View sessions'],
    ['How do I track my progress?', 'Once your coach activates your plan, open My training to log daily weight and add a monthly progress photo.', 'dashboard', 'Open My training'],
  ] as const;
  return <section className="mx-auto max-w-6xl px-5 py-10 text-white md:px-8">
    <h1 className="mb-7 font-serif text-4xl">Help &amp; support</h1>
    {userId ? <SupportChat key={userId}/> : <button className="coaching-button mb-6" onClick={login}>Sign in to chat with support</button>}
    <div className="grid items-start gap-6 md:grid-cols-[1.5fr_1fr]">
      <div>{topics.map(([question,answer,tab,label]) => <details key={question} className="border-b border-white/15 py-5 first:pt-1">
        <summary className="cursor-pointer font-semibold">{question}</summary>
        <p className="my-3 text-sm leading-6 text-white/70">{answer}</p>
        <button onClick={() => navigate(tab)} className="text-sm font-semibold text-[#ff804c]">{label} →</button>
      </details>)}</div>
      <aside className="rounded-2xl border border-white/10 bg-[#151515] p-6">

        <Mail color="#ff804c"/><h2 className="my-3 text-xl">Contact the team</h2>
        <a className="break-all text-sm underline underline-offset-4" href={emailLink(contact.email,'Account support')}>{contact.email}</a>
        <p className="mt-4 text-sm leading-6 text-white/65">For order issues, use the support link on your payment record. Never send passwords, OTPs or card details.</p>
      </aside>
    </div>
  </section>;
}

function ReceiptDownload({ record }: { record: PaymentRecord }) {
  const [state,setState] = useState<'idle'|'busy'|'error'>('idle');
  if (!hasReceipt(record)) return null;
  async function download() {
    setState('busy');
    try {
      const query = new URLSearchParams({receipt:record.payment!, category:record.category});
      const response = await authedFetch('/api/member/billing?'+query);
      if (!response.ok || !response.headers.get('content-type')?.includes('application/pdf')) throw new Error();
      const link = document.createElement('a');
      link.href = URL.createObjectURL(await response.blob());
      link.download = 'FitKaizen-'+record.payment+'.pdf';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(()=>URL.revokeObjectURL(link.href),60000);
      setState('idle');
    } catch { setState('error'); }
  }
  return <button disabled={state==='busy'} onClick={download} className="rounded-lg bg-[#ff995e] px-4 py-3 text-black">
    {state==='busy'?'Preparing PDF…':state==='error'?'Download failed · Retry':'Download receipt (PDF)'}
  </button>;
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
      : !sessions && filter!=='Store' && <ContentSkeleton rows={orders.length?1:3} label="Checking consultation payments"/>}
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
        <p className="text-xs">Payment records and receipts are not GST tax invoices.</p>
        <p>Order reference · {p.order}</p>{p.payment && <p>Payment reference · {p.payment}</p>}
        <div className="flex flex-wrap gap-5 pt-4 font-semibold text-[#ff8955] print:hidden">
          <ReceiptDownload record={p}/>
          <button onClick={() => navigate(p.category === 'Store' ? 'library' : 'dashboard')}>{p.category === 'Store' ? 'My Library' : 'My training'}</button>
          <button className="flex items-center gap-2" onClick={e => {
            const record = e.currentTarget.closest('details')!;
            record.setAttribute('data-print-payment','');
            try { window.print(); } finally { record.removeAttribute('data-print-payment'); }
          }}><Printer size={15}/>Print record</button>
          <a href={emailLink(contact.email,'Payment support','Order reference: ' + p.order)}>Get help</a>
        </div>
      </div>
    </details>)}
  </section>;
}
