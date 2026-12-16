'use client';

import { ReactNode, useCallback, useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import { FaqItem, Testimonial } from '../types';
import {
  DEFAULT_SITE_CONTENT,
  SiteContent,
  SiteStat,
  SiteStep,
  emitSiteContentUpdate,
  normalizeSiteContent,
} from '../lib/siteContent';
import { supabase } from '../lib/supabase';
import { useToast } from './ToastProvider';
import { LoadingLabel, Skeleton, SkeletonRows } from './Skeleton';
import { validFee } from '../lib/consultation';
import ImageUploadField from './ImageUploadField';

interface SiteContentAdminProps {
  isDemo: boolean;
}

type ContentTab =
  | 'pages'
  | 'global'
  | 'home'
  | 'story'
  | 'clients'
  | 'training'
  | 'services'
  | 'answers';

const TABS: Array<{ id: ContentTab; label: string; description: string }> = [
  { id: 'pages', label: 'Page text & figures', description: 'Search by page, phrase or number' },
  { id: 'global', label: 'Brand & contact', description: 'Name, footer, social links and core imagery' },
  { id: 'home', label: 'Home', description: 'Hero, method, coaching, testimonials and FAQ' },
  { id: 'story', label: 'Story', description: 'About page narrative, portrait and values' },
  { id: 'clients', label: 'Clients', description: 'Results page copy and transformations' },
  { id: 'training', label: 'Booking fee & calendar', description: 'Training hero, calendar and deposit copy' },
  { id: 'services', label: 'Services', description: 'Business services, pricing and inquiry copy' },
  { id: 'answers', label: 'Testimonials & FAQ', description: 'Shared social proof and question bank' },
];

const inputClass =
  'w-full border border-white/15 bg-[#080808] px-3.5 py-3 font-sans text-sm text-white placeholder:text-white/25 focus:border-white focus:outline-none disabled:opacity-50';
const labelClass =
  'mb-1.5 block text-xs font-medium tracking-wide text-white/75';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function Field({
  label,
  value,
  onChange,
  textarea = false,
  rows = 3,
  type = 'text',
  placeholder,
  help,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  textarea?: boolean;
  rows?: number;
  type?: 'text' | 'number';
  placeholder?: string;
  help?: string;
  disabled?: boolean;
}) {
  return (
    <label className="block">
      <span className={labelClass}>{label}</span>
      {textarea ? (
        <textarea
          value={value}
          rows={rows}
          placeholder={placeholder}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          className={`${inputClass} resize-y`}
        />
      ) : (
        <input
          type={type}
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          className={inputClass}
        />
      )}
      {help && <p className="mt-1.5 text-[10px] leading-relaxed text-white/30">{help}</p>}
    </label>
  );
}

function ListEditor<T>({
  title,
  description,
  items,
  onChange,
  create,
  addLabel,
  renderItem,
  disabled,
}: {
  title: string;
  description?: string;
  items: T[];
  onChange: (items: T[]) => void;
  create: () => T;
  addLabel: string;
  renderItem: (item: T, patch: (partial: Partial<T>) => void) => ReactNode;
  disabled?: boolean;
}) {
  const updateAt = (index: number, patch: Partial<T>) => {
    onChange(items.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)));
  };
  const move = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  return (
    <div className="border border-white/10">
      <div className="flex flex-col gap-3 border-b border-white/10 bg-white/[0.02] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/60">{title}</p>
          {description && <p className="mt-1 text-[10px] leading-relaxed text-white/30">{description}</p>}
        </div>
        <button
          type="button"
          onClick={() => onChange([...items, create()])}
          disabled={disabled}
          className="inline-flex flex-none items-center gap-2 border border-white/20 px-3 py-2 text-[9px] font-bold uppercase tracking-[0.14em] text-white/60 transition-colors hover:border-white hover:text-white disabled:opacity-40"
        >
          <Plus className="h-3 w-3" /> {addLabel}
        </button>
      </div>
      {items.length === 0 ? (
        <p className="px-4 py-5 text-[11px] text-white/30">Nothing here yet.</p>
      ) : (
        <div className="divide-y divide-white/10">
          {items.map((item, index) => (
            <div key={index} className="p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-white/25">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => move(index, -1)}
                    disabled={disabled || index === 0}
                    className="flex h-7 w-7 items-center justify-center border border-white/10 text-white/35 transition-colors hover:border-white/40 hover:text-white disabled:opacity-20"
                    aria-label="Move up"
                  >
                    <ChevronUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(index, 1)}
                    disabled={disabled || index === items.length - 1}
                    className="flex h-7 w-7 items-center justify-center border border-white/10 text-white/35 transition-colors hover:border-white/40 hover:text-white disabled:opacity-20"
                    aria-label="Move down"
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange(items.filter((_, itemIndex) => itemIndex !== index))}
                    disabled={disabled}
                    className="flex h-7 w-7 items-center justify-center border border-white/10 text-white/35 transition-colors hover:border-white/50 hover:text-white disabled:opacity-20"
                    aria-label="Remove entry"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              {renderItem(item, (partial) => updateAt(index, partial))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function TextListEditor({
  title,
  items,
  onChange,
  addLabel,
  placeholder,
  disabled,
}: {
  title: string;
  items: string[];
  onChange: (items: string[]) => void;
  addLabel: string;
  placeholder?: string;
  disabled?: boolean;
}) {
  return (
    <div className="border border-white/10">
      <div className="flex flex-col gap-3 border-b border-white/10 bg-white/[0.02] p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/60">{title}</p>
        <button
          type="button"
          onClick={() => onChange([...items, ''])}
          disabled={disabled}
          className="inline-flex flex-none items-center gap-2 border border-white/20 px-3 py-2 text-[9px] font-bold uppercase tracking-[0.14em] text-white/60 transition-colors hover:border-white hover:text-white disabled:opacity-40"
        >
          <Plus className="h-3 w-3" /> {addLabel}
        </button>
      </div>
      {items.length === 0 ? (
        <p className="px-4 py-5 text-[11px] text-white/30">Nothing here yet.</p>
      ) : (
        <div className="divide-y divide-white/10">
          {items.map((item, index) => (
            <div key={index} className="flex items-start gap-2 p-3">
              <span className="mt-3 w-5 flex-none font-mono text-[8px] text-white/20">
                {String(index + 1).padStart(2, '0')}
              </span>
              <textarea
                value={item}
                rows={2}
                placeholder={placeholder}
                disabled={disabled}
                onChange={(event) =>
                  onChange(items.map((entry, itemIndex) => (itemIndex === index ? event.target.value : entry)))
                }
                className={`${inputClass} resize-y`}
              />
              <button
                type="button"
                onClick={() => onChange(items.filter((_, itemIndex) => itemIndex !== index))}
                disabled={disabled}
                className="mt-1 flex h-8 w-8 flex-none items-center justify-center border border-white/10 text-white/35 transition-colors hover:border-white/50 hover:text-white disabled:opacity-20"
                aria-label="Remove entry"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StatList({
  title,
  items,
  onChange,
  disabled,
}: {
  title: string;
  items: SiteStat[];
  onChange: (items: SiteStat[]) => void;
  disabled?: boolean;
}) {
  return (
    <ListEditor
      title={title}
      items={items}
      onChange={onChange}
      create={() => ({ label: 'Label', value: 'Value' })}
      addLabel="Add stat"
      disabled={disabled}
      renderItem={(item, patch) => (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Label" value={item.label} onChange={(value) => patch({ label: value })} disabled={disabled} />
          <Field label="Value" value={item.value} onChange={(value) => patch({ value })} disabled={disabled} />
        </div>
      )}
    />
  );
}

function StepList({
  title,
  items,
  onChange,
  disabled,
}: {
  title: string;
  items: SiteStep[];
  onChange: (items: SiteStep[]) => void;
  disabled?: boolean;
}) {
  return (
    <ListEditor
      title={title}
      items={items}
      onChange={onChange}
      create={() => ({ index: String(items.length + 1).padStart(2, '0'), title: 'New step', body: '' })}
      addLabel="Add step"
      disabled={disabled}
      renderItem={(item, patch) => (
        <div className="grid gap-3 sm:grid-cols-[100px_minmax(0,1fr)]">
          <Field label="Number" value={item.index} onChange={(value) => patch({ index: value })} disabled={disabled} />
          <Field label="Title" value={item.title} onChange={(value) => patch({ title: value })} disabled={disabled} />
          <div className="sm:col-span-2">
            <Field label="Body" value={item.body} textarea onChange={(value) => patch({ body: value })} disabled={disabled} />
          </div>
        </div>
      )}
    />
  );
}

function SectionHeader({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <div className="mb-5 border-b border-white/10 pb-4">
      <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/35">{eyebrow}</p>
      <h3 className="mt-2 font-serif text-2xl">{title}</h3>
      {children}
    </div>
  );
}

export default function SiteContentAdmin({ isDemo }: SiteContentAdminProps) {
  const { toast, confirm } = useToast();
  const [draft, setDraft] = useState<SiteContent>(() => clone(DEFAULT_SITE_CONTENT));
  const [activeTab, setActiveTab] = useState<ContentTab>('pages');
  const [page, setPage] = useState('Home');
  const [query, setQuery] = useState('');
  const search = query.trim().toLowerCase().replaceAll(',', '');
  const sections = Object.entries(draft.pages).flatMap(([name, fields]) => {
    if (!search && page !== name) return [];
    const matches = Object.entries(fields).filter(([key, value]) =>
      !search || [name, key, value, DEFAULT_SITE_CONTENT.pages[name][key]]
        .join(' ').toLowerCase().replaceAll(',', '').includes(search)
    );
    return matches.length ? [{ name, matches }] : [];
  });
  const [loading, setLoading] = useState(!isDemo);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);

  const load = useCallback(async () => {
    if (isDemo) {
      setDraft(clone(DEFAULT_SITE_CONTENT));
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from('site_content')
      .select('content, updated_at')
      .eq('key', 'site')
      .maybeSingle();
    setLoading(false);
    setLoadFailed(Boolean(error));
    if (error) {
      console.error('Site content fetch failed:', error);
      toast('Site content could not be loaded; showing bundled copy.', 'error');
      setDraft(clone(DEFAULT_SITE_CONTENT));
      return;
    }
    setDraft(normalizeSiteContent(data?.content));
    setSavedAt(data?.updated_at ? new Date(data.updated_at) : null);
  }, [isDemo, toast]);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDemo]);

  const update = useCallback((mutator: (next: SiteContent) => void) => {
    setDraft((previous) => {
      const next = clone(previous);
      mutator(next);
      return next;
    });
  }, []);

  const handleSave = async () => {
    if (isDemo) {
      toast('Demo mode: content is read-only until Supabase is connected.', 'warning');
      return;
    }
    if (!validFee(draft.consultationFee)) {
      setActiveTab('training');
      toast('Enter a whole rupee fee between 1 and 100,000. ₹199 is reserved for legacy refunds.', 'error');
      return;
    }
    setSaving(true);
    const { error } = await supabase.from('site_content').upsert(
      {
        key: 'site',
        content: draft,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'key' }
    );
    setSaving(false);
    if (error) {
      console.error('Site content save failed:', error);
      toast('Site content could not be saved.', 'error');
      return;
    }
    setSavedAt(new Date());
    emitSiteContentUpdate();
    toast('Website content published.', 'success');
  };

  const handleReset = async () => {
    const ok = await confirm('Replace the draft with the bundled defaults? Nothing publishes until you save.');
    if (!ok) return;
    setDraft(clone(DEFAULT_SITE_CONTENT));
    toast('Draft reset to bundled defaults.', 'info');
  };

  const transformList = draft.clients.transformations;

  return (
    <div className="space-y-6">
      <section className="border border-white/10 bg-[#0b0b0b]">
        <div className="flex flex-col gap-4 border-b border-white/10 p-5 md:flex-row md:items-end md:justify-between md:p-7">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/40">
              Public website
            </p>
            <h2 className="mt-2 font-serif text-2xl md:text-3xl">Site content & images</h2>
            <p className="mt-2 max-w-2xl text-[11px] leading-relaxed text-white/40">
              Every field below is published to the public site when you save. Catalog items
              (cookbooks, plans, events, training packages) have their own sections.
            </p>
            {savedAt && (
              <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.12em] text-white/25">
                Last published {savedAt.toLocaleString('en-US')}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => void load()}
              className="flex h-9 w-9 items-center justify-center border border-white/15 text-white/50 transition-colors hover:border-white/40 hover:text-white"
              aria-label="Reload saved content"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={() => void handleReset()}
              className="inline-flex items-center gap-2 border border-white/15 px-4 py-2.5 text-[9px] font-bold uppercase tracking-[0.14em] text-white/50 transition-colors hover:border-white hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset draft
            </button>
            <button
              onClick={() => void handleSave()}
              disabled={saving || loading || loadFailed || isDemo}
              className="inline-flex items-center gap-2 bg-white px-4 py-2.5 text-[9px] font-bold uppercase tracking-[0.16em] text-[#080808] transition-colors hover:bg-[#d4d4d4] disabled:opacity-40"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Publish content
            </button>
          </div>
        </div>

        {loadFailed && <p className="p-4 text-orange-300">Reload saved content before publishing. The last read failed.</p>}
        {isDemo && (
          <p className="border-b border-dashed border-white/15 px-5 py-3 text-[10px] leading-relaxed text-white/40 md:px-7">
            Sample mode: you can inspect the content model, but publishing unlocks when Supabase is connected.
          </p>
        )}

        <div className="flex flex-wrap gap-1 border-b border-white/10 p-3">
          {TABS.map((tab, index) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`border px-3 py-2 text-left transition-colors ${
                activeTab === tab.id
                  ? 'border-white bg-white text-[#080808]'
                  : 'border-white/10 text-white/70 hover:border-white/30 hover:text-white'
              }`}
            >
              <span className={`mr-2 font-mono text-[8px] ${activeTab === tab.id ? 'text-[#080808]/45' : 'text-white/20'}`}>
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="text-xs font-semibold">{tab.label}</span>
            </button>
          ))}
        </div>

        <div className="p-5 md:p-7">
          {loading ? (
            <div className="space-y-5" aria-busy="true">
              <LoadingLabel label="Loading site content" />
              <Skeleton className="h-4 w-1/3" />
              <SkeletonRows rows={3} rowClassName="h-12" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : (
            <>
              {activeTab === 'pages' && (
                <div className="space-y-6">
                  <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
                    <label>
                      <span className={labelClass}>Page</span>
                      <select className={inputClass} value={page} onChange={event => {
                        setPage(event.target.value);
                        setQuery('');
                      }}>
                        {Object.keys(draft.pages).map(name => <option key={name}>{name}</option>)}
                      </select>
                    </label>
                    <label>
                      <span className={labelClass}>Search all page text</span>
                      <input type="search" className={inputClass} placeholder="Try nutrition, 7,500 or Saketh"
                        value={query} onChange={event => setQuery(event.target.value)} />
                    </label>
                  </div>
                  <p className="text-sm leading-relaxed text-white/70">
                    Edit the words and figures visitors see. For checkout prices, use the product catalog or
                    {' '}<button className="text-orange-300 underline" onClick={() => setActiveTab('training')}>booking fee settings</button>.
                    {' '}Keep <code>{'{fee}'}</code> in the text to show the current fee (₹{draft.consultationFee}).
                  </p>
                  {!sections.length && <p>No matches. Check the hero, contact and catalog sections as well.</p>}
                  {sections.map(({ name, matches }) => (
                    <section key={name}>
                      <h3 className="mb-4 border-b border-white/15 pb-3 font-serif text-2xl">{name} <small className="text-sm text-white/60">{matches.length} {matches.length === 1 ? 'field' : 'fields'}</small></h3>
                      <div className="grid gap-5 xl:grid-cols-2">
                        {matches.map(([key, value]) => {
                          const original: string = DEFAULT_SITE_CONTENT.pages[name][key];
                          const multiline = original.includes('\n');
                          const label = multiline ? key.replace(/([A-Z])/g, ' $1') : original.length > 55 ? original.slice(0, 52) + '…' : original;
                          return (
                            <div key={key} className={multiline || original.length > 90 ? 'xl:col-span-2' : ''}>
                              <Field label={label} value={value} disabled={isDemo}
                                textarea={multiline || original.length > 55} rows={multiline ? 8 : 3}
                                help={multiline ? (key.endsWith('Profile') ? 'Name, role, focus and bio on separate lines, then one responsibility per line.' : original.includes(' | ') ? 'One item per line. Separate title and description with |.' : 'One item per line.') : undefined}
                                onChange={text => update(next => { next.pages[name][key] = text; })} />
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  ))}
                  <button disabled={saving || loading || loadFailed || isDemo} onClick={() => void handleSave()}
                    className="rounded bg-white px-5 py-3 text-sm font-semibold text-black disabled:opacity-40">
                    {saving ? 'Publishing…' : 'Publish content'}
                  </button>
                </div>
              )}
              {activeTab === 'global' && (
                <div className="space-y-8">
                  <SectionHeader eyebrow="01 — Brand" title="Identity & footer">
                    <p className="mt-2 text-[11px] leading-relaxed text-white/35">
                      {TABS[0].description}
                    </p>
                  </SectionHeader>
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field
                      label="Brand name"
                      value={draft.global.brandName}
                      onChange={(value) => update((next) => { next.global.brandName = value; })}
                      disabled={isDemo}
                    />
                    <Field
                      label="Brand role"
                      value={draft.global.brandRole}
                      onChange={(value) => update((next) => { next.global.brandRole = value; })}
                      disabled={isDemo}
                    />
                    <div className="md:col-span-2">
                      <Field
                        label="Footer description"
                        value={draft.global.footerDescription}
                        textarea
                        onChange={(value) => update((next) => { next.global.footerDescription = value; })}
                        disabled={isDemo}
                      />
                    </div>
                    <Field
                      label="Footer signature"
                      value={draft.global.footerSignature}
                      onChange={(value) => update((next) => { next.global.footerSignature = value; })}
                      disabled={isDemo}
                    />
                    <Field
                      label="Portrait quote attribution"
                      value={draft.global.portraitQuoteBy}
                      onChange={(value) => update((next) => { next.global.portraitQuoteBy = value; })}
                      disabled={isDemo}
                    />
                    <div className="md:col-span-2">
                      <Field
                        label="Portrait quote"
                        value={draft.global.portraitQuote}
                        textarea
                        rows={2}
                        onChange={(value) => update((next) => { next.global.portraitQuote = value; })}
                        disabled={isDemo}
                      />
                    </div>
                  </div>

                  <SectionHeader eyebrow="02 — Contact" title="Links & channels" />
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field
                      label="Instagram URL"
                      value={draft.contact.instagram}
                      onChange={(value) => update((next) => { next.contact.instagram = value; })}
                      disabled={isDemo}
                    />
                    <Field
                      label="Instagram handle"
                      value={draft.contact.instagramHandle}
                      onChange={(value) => update((next) => { next.contact.instagramHandle = value; })}
                      disabled={isDemo}
                    />
                    <Field
                      label="Email"
                      value={draft.contact.email}
                      onChange={(value) => update((next) => { next.contact.email = value; })}
                      disabled={isDemo}
                    />
                    <Field
                      label="WhatsApp number"
                      value={draft.contact.whatsapp}
                      help="Digits only, with country code. Leave blank to hide WhatsApp."
                      onChange={(value) => update((next) => { next.contact.whatsapp = value; })}
                      disabled={isDemo}
                    />
                    <Field
                      label="TikTok URL"
                      value={draft.contact.tiktok}
                      onChange={(value) => update((next) => { next.contact.tiktok = value; })}
                      disabled={isDemo}
                    />
                    <Field
                      label="YouTube URL"
                      value={draft.contact.youtube}
                      onChange={(value) => update((next) => { next.contact.youtube = value; })}
                      disabled={isDemo}
                    />
                  </div>

                  <SectionHeader eyebrow="03 — Images" title="Core photography" />
                  <div className="grid gap-6 md:grid-cols-2">
                    <ImageUploadField label="Consultation · Saketh (defaults to Story portrait)"
                      value={draft.global.sakethImage} folder="site-global" disabled={isDemo}
                      onChange={value => update(next => { next.global.sakethImage = value; })} />
                    <ImageUploadField label="Consultation · Akash"
                      value={draft.global.akashImage} folder="site-global" disabled={isDemo}
                      onChange={value => update(next => { next.global.akashImage = value; })} />
                    <ImageUploadField label="Second home slide · clear to disable rotation"
                      value={draft.global.secondaryHeroImage} folder="site-global" disabled={isDemo}
                      onChange={value => update(next => { next.global.secondaryHeroImage = value; })} />
                    <ImageUploadField
                      label="Home portrait"
                      value={draft.global.heroImage}
                      onChange={(value) => update((next) => { next.global.heroImage = value; })}
                      folder="site-global"
                      disabled={isDemo}
                    />
                    <ImageUploadField
                      label="Story portrait"
                      value={draft.global.storyImage}
                      onChange={(value) => update((next) => { next.global.storyImage = value; })}
                      folder="site-global"
                      disabled={isDemo}
                    />
                    <ImageUploadField
                      label="Coaching image"
                      value={draft.global.coachingImage}
                      onChange={(value) => update((next) => { next.global.coachingImage = value; })}
                      folder="site-global"
                      disabled={isDemo}
                    />
                    <ImageUploadField
                      label="CTA texture"
                      value={draft.global.ctaTexture}
                      onChange={(value) => update((next) => { next.global.ctaTexture = value; })}
                      folder="site-global"
                      disabled={isDemo}
                    />
                  </div>
                </div>
              )}

              {activeTab === 'home' && (
                <div className="space-y-8">
                  <SectionHeader eyebrow="01 — Hero" title="First screen" />
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="md:col-span-2">
                      <Field label="Eyebrow" value={draft.home.eyebrow} onChange={(value) => update((next) => { next.home.eyebrow = value; })} disabled={isDemo} />
                    </div>
                    <Field label="Headline line 1" value={draft.home.titleLine1} onChange={(value) => update((next) => { next.home.titleLine1 = value; })} disabled={isDemo} />
                    <Field label="Headline line 2" value={draft.home.titleLine2} onChange={(value) => update((next) => { next.home.titleLine2 = value; })} disabled={isDemo} />
                    <div className="md:col-span-2">
                      <Field label="Intro" value={draft.home.intro} textarea onChange={(value) => update((next) => { next.home.intro = value; })} disabled={isDemo} />
                    </div>
                    <Field label="Primary button" value={draft.home.primaryCta} onChange={(value) => update((next) => { next.home.primaryCta = value; })} disabled={isDemo} />
                    <Field label="Secondary button" value={draft.home.secondaryCta} onChange={(value) => update((next) => { next.home.secondaryCta = value; })} disabled={isDemo} />
                  </div>
                  <label className="flex items-center gap-3 text-sm">
                    <input type="checkbox" checked={draft.home.showStats} disabled={isDemo}
                      onChange={event => update(next => { next.home.showStats = event.target.checked; })} />
                    Show these figures under the homepage hero
                  </label>
                  <StatList
                    title="Hero stats"
                    items={draft.home.stats}
                    onChange={(items) => update((next) => { next.home.stats = items; })}
                    disabled={isDemo}
                  />

                  <button className="text-sm text-orange-300 underline" onClick={() => {
                    setPage('Home');
                    setQuery('');
                    setActiveTab('pages');
                  }}>Edit remaining page text</button>
                </div>
              )}

              {activeTab === 'story' && (
                <div className="space-y-8">
                  <SectionHeader eyebrow="01 — Story" title="About page" />
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Eyebrow" value={draft.story.eyebrow} onChange={(value) => update((next) => { next.story.eyebrow = value; })} disabled={isDemo} />
                    <Field label="Title line 1" value={draft.story.titleLine1} onChange={(value) => update((next) => { next.story.titleLine1 = value; })} disabled={isDemo} />
                    <Field label="Title line 2" value={draft.story.titleLine2} onChange={(value) => update((next) => { next.story.titleLine2 = value; })} disabled={isDemo} />
                    <div className="md:col-span-2">
                      <Field label="Intro" value={draft.story.intro} textarea onChange={(value) => update((next) => { next.story.intro = value; })} disabled={isDemo} />
                    </div>
                  </div>
                  <button className="text-sm text-orange-300 underline" onClick={() => {
                    setPage('Story');
                    setQuery('');
                    setActiveTab('pages');
                  }}>Edit remaining page text</button>
                </div>
              )}

              {activeTab === 'clients' && (
                <div className="space-y-8">
                  <SectionHeader eyebrow="01 — Results" title="Clients page" />
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Eyebrow" value={draft.clients.eyebrow} onChange={(value) => update((next) => { next.clients.eyebrow = value; })} disabled={isDemo} />
                    <Field label="Title line 1" value={draft.clients.titleLine1} onChange={(value) => update((next) => { next.clients.titleLine1 = value; })} disabled={isDemo} />
                    <Field label="Title line 2" value={draft.clients.titleLine2} onChange={(value) => update((next) => { next.clients.titleLine2 = value; })} disabled={isDemo} />
                    <div className="md:col-span-2">
                      <Field label="Intro" value={draft.clients.intro} textarea onChange={(value) => update((next) => { next.clients.intro = value; })} disabled={isDemo} />
                    </div>
                  </div>
                  <StatList
                    title="Client facts"
                    items={draft.clients.facts}
                    onChange={(items) => update((next) => { next.clients.facts = items; })}
                    disabled={isDemo}
                  />
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Work eyebrow" value={draft.clients.workEyebrow} onChange={(value) => update((next) => { next.clients.workEyebrow = value; })} disabled={isDemo} />
                    <Field label="Work heading" value={draft.clients.workHeading} onChange={(value) => update((next) => { next.clients.workHeading = value; })} disabled={isDemo} />
                    <div className="md:col-span-2">
                      <Field label="Work note" value={draft.clients.workNote} textarea onChange={(value) => update((next) => { next.clients.workNote = value; })} disabled={isDemo} />
                    </div>
                  </div>

                  <ListEditor
                    title="Transformations"
                    description="Before/after images and the story for each client."
                    items={transformList}
                    onChange={(items) => update((next) => { next.clients.transformations = items; })}
                    create={() => ({
                      name: 'New client',
                      phase: 'Transformation',
                      before: '',
                      after: '',
                      note: '',
                    })}
                    addLabel="Add transformation"
                    disabled={isDemo}
                    renderItem={(item, patch) => (
                      <div className="space-y-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <Field label="Name" value={item.name} onChange={(value) => patch({ name: value })} disabled={isDemo} />
                          <Field label="Phase" value={item.phase} onChange={(value) => patch({ phase: value })} disabled={isDemo} />
                          <div className="sm:col-span-2">
                            <Field label="Note" value={item.note} textarea onChange={(value) => patch({ note: value })} disabled={isDemo} />
                          </div>
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <ImageUploadField
                            label="Before image"
                            value={item.before}
                            onChange={(value) => patch({ before: value })}
                            folder="site-clients"
                            disabled={isDemo}
                          />
                          <ImageUploadField
                            label="After image"
                            value={item.after}
                            onChange={(value) => patch({ after: value })}
                            folder="site-clients"
                            disabled={isDemo}
                          />
                        </div>
                      </div>
                    )}
                  />

                  <SectionHeader eyebrow="02 — Social proof" title="Testimonials & principles" />
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Testimonials eyebrow" value={draft.clients.testimonialsEyebrow} onChange={(value) => update((next) => { next.clients.testimonialsEyebrow = value; })} disabled={isDemo} />
                    <Field label="Testimonials heading" value={draft.clients.testimonialsHeading} onChange={(value) => update((next) => { next.clients.testimonialsHeading = value; })} disabled={isDemo} />
                    <Field label="Principles eyebrow" value={draft.clients.principlesEyebrow} onChange={(value) => update((next) => { next.clients.principlesEyebrow = value; })} disabled={isDemo} />
                    <Field label="Principles heading" value={draft.clients.principlesHeading} onChange={(value) => update((next) => { next.clients.principlesHeading = value; })} disabled={isDemo} />
                    <Field label="Principles button" value={draft.clients.principlesCta} onChange={(value) => update((next) => { next.clients.principlesCta = value; })} disabled={isDemo} />
                  </div>
                  <StepList
                    title="Client principles"
                    items={draft.clients.principles}
                    onChange={(items) => update((next) => { next.clients.principles = items; })}
                    disabled={isDemo}
                  />
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Closing eyebrow" value={draft.clients.closingEyebrow} onChange={(value) => update((next) => { next.clients.closingEyebrow = value; })} disabled={isDemo} />
                    <Field label="Closing heading" value={draft.clients.closingHeading} onChange={(value) => update((next) => { next.clients.closingHeading = value; })} disabled={isDemo} />
                    <Field label="Closing button 1" value={draft.clients.closingPrimary} onChange={(value) => update((next) => { next.clients.closingPrimary = value; })} disabled={isDemo} />
                    <Field label="Closing button 2" value={draft.clients.closingSecondary} onChange={(value) => update((next) => { next.clients.closingSecondary = value; })} disabled={isDemo} />
                  </div>
                </div>
              )}

              {activeTab === 'training' && (
                <div className="space-y-8">
                  <Field label="Consultation fee in rupees · both coaches" type="number"
                    value={draft.consultationFee ? String(draft.consultationFee) : ''} disabled={isDemo}
                    help="Publishing changes new bookings only. ₹199 is reserved for legacy refunds."
                    onChange={text => update(next => { next.consultationFee = Number(text); })} />
                  <SectionHeader eyebrow="01 — Training" title="Hero & calendar copy" />
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="md:col-span-2">
                      <Field label="Intro" value={draft.training.intro} textarea onChange={(value) => update((next) => { next.training.intro = value; })} disabled={isDemo} />
                    </div>
                    <Field label="Calendar eyebrow" value={draft.training.calendar.eyebrow} onChange={(value) => update((next) => { next.training.calendar.eyebrow = value; })} disabled={isDemo} />
                    <Field label="Calendar heading" value={draft.training.calendar.heading} onChange={(value) => update((next) => { next.training.calendar.heading = value; })} disabled={isDemo} />
                    <div className="md:col-span-2">
                      <Field label="No-slots body" value={draft.training.calendar.noSlotsBody} textarea onChange={(value) => update((next) => { next.training.calendar.noSlotsBody = value; })} disabled={isDemo} />
                    </div>
                    <div className="md:col-span-2">
                      <Field label="Calendar policy note" value={draft.training.calendar.policyNote} textarea onChange={(value) => update((next) => { next.training.calendar.policyNote = value; })} disabled={isDemo} />
                    </div>
                  </div>

                  <SectionHeader eyebrow="02 — Packages" title="Catalog section copy" />
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="md:col-span-2">
                      <Field label="Packages body" value={draft.training.packagesBody} textarea onChange={(value) => update((next) => { next.training.packagesBody = value; })} disabled={isDemo} />
                    </div>
                  </div>

                  <SectionHeader eyebrow="03 — Deposit" title="Consultation policy" />
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Deposit section label" value={draft.training.depositTitle} onChange={(value) => update((next) => { next.training.depositTitle = value; })} disabled={isDemo} />
                    <div className="md:col-span-2">
                      <Field label="Deposit note" value={draft.training.depositNote} textarea onChange={(value) => update((next) => { next.training.depositNote = value; })} disabled={isDemo} />
                    </div>
                  </div>
                  <p className="border border-dashed border-white/15 px-4 py-3 text-[10px] leading-relaxed text-white/35">
                    Use {'{fee}'} to display the live consultation fee.
                  </p>
                </div>
              )}

              {activeTab === 'services' && (
                <div className="space-y-8">
                  <SectionHeader eyebrow="01 — Services" title="Page intro" />
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Eyebrow" value={draft.services.eyebrow} onChange={(value) => update((next) => { next.services.eyebrow = value; })} disabled={isDemo} />
                    <Field label="Heading" value={draft.services.heading} onChange={(value) => update((next) => { next.services.heading = value; })} disabled={isDemo} />
                    <div className="md:col-span-2">
                      <Field label="Intro" value={draft.services.intro} textarea onChange={(value) => update((next) => { next.services.intro = value; })} disabled={isDemo} />
                    </div>
                  </div>

                  <SectionHeader eyebrow="02 — Restaurant" title="Restaurant consulting" />
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Title" value={draft.services.restaurantTitle} onChange={(value) => update((next) => { next.services.restaurantTitle = value; })} disabled={isDemo} />
                    <Field
                      label="Starting price (₹)"
                      type="number"
                      value={String(draft.services.restaurantStartingPrice)}
                      onChange={(value) => update((next) => { next.services.restaurantStartingPrice = Number(value) || 0; })}
                      disabled={isDemo}
                    />
                    <div className="md:col-span-2">
                      <Field label="Description" value={draft.services.restaurantDescription} textarea onChange={(value) => update((next) => { next.services.restaurantDescription = value; })} disabled={isDemo} />
                    </div>
                  </div>
                  <TextListEditor
                    title="Restaurant services"
                    items={draft.services.restaurantServices}
                    onChange={(items) => update((next) => { next.services.restaurantServices = items; })}
                    addLabel="Add service"
                    disabled={isDemo}
                  />

                  <SectionHeader eyebrow="03 — Recipes" title="Recipe development" />
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Title" value={draft.services.recipeTitle} onChange={(value) => update((next) => { next.services.recipeTitle = value; })} disabled={isDemo} />
                    <div />
                    <Field
                      label="Minimum price (₹)"
                      type="number"
                      value={String(draft.services.recipePriceMin)}
                      onChange={(value) => update((next) => { next.services.recipePriceMin = Number(value) || 0; })}
                      disabled={isDemo}
                    />
                    <Field
                      label="Maximum price (₹)"
                      type="number"
                      value={String(draft.services.recipePriceMax)}
                      onChange={(value) => update((next) => { next.services.recipePriceMax = Number(value) || 0; })}
                      disabled={isDemo}
                    />
                    <div className="md:col-span-2">
                      <Field label="Description" value={draft.services.recipeDescription} textarea onChange={(value) => update((next) => { next.services.recipeDescription = value; })} disabled={isDemo} />
                    </div>
                  </div>
                  <TextListEditor
                    title="Recipe services"
                    items={draft.services.recipeServices}
                    onChange={(items) => update((next) => { next.services.recipeServices = items; })}
                    addLabel="Add service"
                    disabled={isDemo}
                  />

                  <SectionHeader eyebrow="04 — Inquiry" title="Form copy" />
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Inquiry heading" value={draft.services.inquiryHeading} onChange={(value) => update((next) => { next.services.inquiryHeading = value; })} disabled={isDemo} />
                    <div className="md:col-span-2">
                      <Field label="Success message" value={draft.services.inquirySuccess} textarea onChange={(value) => update((next) => { next.services.inquirySuccess = value; })} disabled={isDemo} />
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'answers' && (
                <div className="space-y-8">
                  <SectionHeader eyebrow="01 — Testimonials" title="Shared social proof">
                    <p className="mt-2 text-[11px] leading-relaxed text-white/35">
                      These entries appear on the home page and the clients page.
                    </p>
                  </SectionHeader>
                  <ListEditor
                    title="Testimonials"
                    items={draft.testimonials}
                    onChange={(items) => update((next) => { next.testimonials = items; })}
                    create={() => ({
                      id: `test-${Date.now()}`,
                      quote: '',
                      name: 'New client',
                      role: 'Client',
                      initials: 'NC',
                    })}
                    addLabel="Add testimonial"
                    disabled={isDemo}
                    renderItem={(item: Testimonial, patch) => (
                      <div className="grid gap-3 sm:grid-cols-3">
                        <Field label="Name" value={item.name} onChange={(value) => patch({ name: value })} disabled={isDemo} />
                        <Field label="Role" value={item.role} onChange={(value) => patch({ role: value })} disabled={isDemo} />
                        <Field label="Initials" value={item.initials} onChange={(value) => patch({ initials: value })} disabled={isDemo} />
                        <div className="sm:col-span-3">
                          <Field label="Quote" value={item.quote} textarea onChange={(value) => patch({ quote: value })} disabled={isDemo} />
                        </div>
                      </div>
                    )}
                  />

                  <SectionHeader eyebrow="02 — FAQ" title="Question bank">
                    <p className="mt-2 text-[11px] leading-relaxed text-white/35">
                      These questions appear in the home page accordion.
                    </p>
                  </SectionHeader>
                  <ListEditor
                    title="FAQs"
                    items={draft.faqs}
                    onChange={(items) => update((next) => { next.faqs = items; })}
                    create={() => ({
                      id: `faq-${Date.now()}`,
                      question: 'New question',
                      answer: '',
                    })}
                    addLabel="Add question"
                    disabled={isDemo}
                    renderItem={(item: FaqItem, patch) => (
                      <div className="space-y-3">
                        <Field label="Question" value={item.question} onChange={(value) => patch({ question: value })} disabled={isDemo} />
                        <Field label="Answer" value={item.answer} textarea onChange={(value) => patch({ answer: value })} disabled={isDemo} />
                      </div>
                    )}
                  />
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
