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
import ImageUploadField from './ImageUploadField';

interface SiteContentAdminProps {
  isDemo: boolean;
}

type ContentTab =
  | 'global'
  | 'home'
  | 'story'
  | 'clients'
  | 'training'
  | 'services'
  | 'answers';

const TABS: Array<{ id: ContentTab; label: string; description: string }> = [
  { id: 'global', label: 'Brand & contact', description: 'Name, footer, social links and core imagery' },
  { id: 'home', label: 'Home', description: 'Hero, method, coaching, testimonials and FAQ' },
  { id: 'story', label: 'Story', description: 'About page narrative, portrait and values' },
  { id: 'clients', label: 'Clients', description: 'Results page copy and transformations' },
  { id: 'training', label: 'Training', description: 'Training hero, calendar and deposit copy' },
  { id: 'services', label: 'Services', description: 'Business services, pricing and inquiry copy' },
  { id: 'answers', label: 'Testimonials & FAQ', description: 'Shared social proof and question bank' },
];

const inputClass =
  'w-full border border-white/15 bg-[#080808] px-3.5 py-3 font-sans text-sm text-white placeholder:text-white/25 focus:border-white focus:outline-none disabled:opacity-50';
const labelClass =
  'mb-1.5 block text-[9px] font-semibold uppercase tracking-[0.18em] text-white/45';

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
  const [activeTab, setActiveTab] = useState<ContentTab>('global');
  const [loading, setLoading] = useState(!isDemo);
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
              disabled={saving || isDemo}
              className="inline-flex items-center gap-2 bg-white px-4 py-2.5 text-[9px] font-bold uppercase tracking-[0.16em] text-[#080808] transition-colors hover:bg-[#d4d4d4] disabled:opacity-40"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Publish content
            </button>
          </div>
        </div>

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
                  : 'border-white/10 text-white/45 hover:border-white/30 hover:text-white'
              }`}
            >
              <span className={`mr-2 font-mono text-[8px] ${activeTab === tab.id ? 'text-[#080808]/45' : 'text-white/20'}`}>
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="text-[9px] font-bold uppercase tracking-[0.12em]">{tab.label}</span>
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
                  <StatList
                    title="Hero stats"
                    items={draft.home.stats}
                    onChange={(items) => update((next) => { next.home.stats = items; })}
                    disabled={isDemo}
                  />

                  <SectionHeader eyebrow="02 — Sections" title="Library, method & coaching" />
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Library eyebrow" value={draft.home.libraryEyebrow} onChange={(value) => update((next) => { next.home.libraryEyebrow = value; })} disabled={isDemo} />
                    <Field label="Library button" value={draft.home.libraryCta} onChange={(value) => update((next) => { next.home.libraryCta = value; })} disabled={isDemo} />
                    <div className="md:col-span-2">
                      <Field label="Library heading" value={draft.home.libraryHeading} onChange={(value) => update((next) => { next.home.libraryHeading = value; })} disabled={isDemo} />
                    </div>
                    <Field label="Method eyebrow" value={draft.home.methodEyebrow} onChange={(value) => update((next) => { next.home.methodEyebrow = value; })} disabled={isDemo} />
                    <Field label="Method button" value={draft.home.methodCta} onChange={(value) => update((next) => { next.home.methodCta = value; })} disabled={isDemo} />
                    <Field label="Method heading" value={draft.home.methodHeading} onChange={(value) => update((next) => { next.home.methodHeading = value; })} disabled={isDemo} />
                    <Field label="Method body" value={draft.home.methodBody} textarea onChange={(value) => update((next) => { next.home.methodBody = value; })} disabled={isDemo} />
                    <Field label="Coaching eyebrow" value={draft.home.coachingEyebrow} onChange={(value) => update((next) => { next.home.coachingEyebrow = value; })} disabled={isDemo} />
                    <Field label="Coaching from price" value={draft.home.coachingFrom} onChange={(value) => update((next) => { next.home.coachingFrom = value; })} disabled={isDemo} />
                    <Field label="Coaching heading" value={draft.home.coachingHeading} onChange={(value) => update((next) => { next.home.coachingHeading = value; })} disabled={isDemo} />
                    <Field label="Coaching button" value={draft.home.coachingCta} onChange={(value) => update((next) => { next.home.coachingCta = value; })} disabled={isDemo} />
                    <div className="md:col-span-2">
                      <Field label="Coaching body" value={draft.home.coachingBody} textarea onChange={(value) => update((next) => { next.home.coachingBody = value; })} disabled={isDemo} />
                    </div>
                  </div>
                  <StepList
                    title="Method steps"
                    items={draft.home.methodSteps}
                    onChange={(items) => update((next) => { next.home.methodSteps = items; })}
                    disabled={isDemo}
                  />
                  <TextListEditor
                    title="Coaching inclusions"
                    items={draft.home.coachingIncludes}
                    onChange={(items) => update((next) => { next.home.coachingIncludes = items; })}
                    addLabel="Add inclusion"
                    placeholder="Weekly check-ins"
                    disabled={isDemo}
                  />

                  <SectionHeader eyebrow="03 — Social proof" title="Clients, questions & CTA" />
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Clients eyebrow" value={draft.home.clientsEyebrow} onChange={(value) => update((next) => { next.home.clientsEyebrow = value; })} disabled={isDemo} />
                    <Field label="Clients button" value={draft.home.clientsCta} onChange={(value) => update((next) => { next.home.clientsCta = value; })} disabled={isDemo} />
                    <Field label="Clients heading" value={draft.home.clientsHeading} onChange={(value) => update((next) => { next.home.clientsHeading = value; })} disabled={isDemo} />
                    <Field label="FAQ eyebrow" value={draft.home.faqEyebrow} onChange={(value) => update((next) => { next.home.faqEyebrow = value; })} disabled={isDemo} />
                    <Field label="FAQ heading" value={draft.home.faqHeading} onChange={(value) => update((next) => { next.home.faqHeading = value; })} disabled={isDemo} />
                    <Field label="FAQ button" value={draft.home.faqCta} onChange={(value) => update((next) => { next.home.faqCta = value; })} disabled={isDemo} />
                    <div className="md:col-span-2">
                      <Field label="FAQ body" value={draft.home.faqBody} textarea onChange={(value) => update((next) => { next.home.faqBody = value; })} disabled={isDemo} />
                    </div>
                    <Field label="Closing eyebrow" value={draft.home.ctaEyebrow} onChange={(value) => update((next) => { next.home.ctaEyebrow = value; })} disabled={isDemo} />
                    <Field label="Closing button 1" value={draft.home.ctaPrimary} onChange={(value) => update((next) => { next.home.ctaPrimary = value; })} disabled={isDemo} />
                    <Field label="Closing title line 1" value={draft.home.ctaTitleLine1} onChange={(value) => update((next) => { next.home.ctaTitleLine1 = value; })} disabled={isDemo} />
                    <Field label="Closing title line 2" value={draft.home.ctaTitleLine2} onChange={(value) => update((next) => { next.home.ctaTitleLine2 = value; })} disabled={isDemo} />
                    <div className="md:col-span-2">
                      <Field label="Closing body" value={draft.home.ctaBody} textarea onChange={(value) => update((next) => { next.home.ctaBody = value; })} disabled={isDemo} />
                    </div>
                    <Field label="Closing button 2" value={draft.home.ctaSecondary} onChange={(value) => update((next) => { next.home.ctaSecondary = value; })} disabled={isDemo} />
                  </div>
                </div>
              )}

              {activeTab === 'story' && (
                <div className="space-y-8">
                  <SectionHeader eyebrow="01 — Story" title="About page" />
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Eyebrow" value={draft.story.eyebrow} onChange={(value) => update((next) => { next.story.eyebrow = value; })} disabled={isDemo} />
                    <Field label="Portrait caption" value={draft.story.portraitCaption} onChange={(value) => update((next) => { next.story.portraitCaption = value; })} disabled={isDemo} />
                    <Field label="Title line 1" value={draft.story.titleLine1} onChange={(value) => update((next) => { next.story.titleLine1 = value; })} disabled={isDemo} />
                    <Field label="Title line 2" value={draft.story.titleLine2} onChange={(value) => update((next) => { next.story.titleLine2 = value; })} disabled={isDemo} />
                    <div className="md:col-span-2">
                      <Field label="Intro" value={draft.story.intro} textarea onChange={(value) => update((next) => { next.story.intro = value; })} disabled={isDemo} />
                    </div>
                    <Field label="Pull quote" value={draft.story.quote} textarea onChange={(value) => update((next) => { next.story.quote = value; })} disabled={isDemo} />
                    <Field label="Quote attribution" value={draft.story.quoteAttribution} textarea onChange={(value) => update((next) => { next.story.quoteAttribution = value; })} disabled={isDemo} />
                    <div className="md:col-span-2">
                      <Field label="Opening paragraph" value={draft.story.body} textarea rows={4} onChange={(value) => update((next) => { next.story.body = value; })} disabled={isDemo} />
                    </div>
                    <Field label="Body heading" value={draft.story.bodyHeading} onChange={(value) => update((next) => { next.story.bodyHeading = value; })} disabled={isDemo} />
                  </div>
                  <div className="md:max-w-xl">
                    <ImageUploadField
                      label="Story portrait"
                      value={draft.story.portraitImage}
                      onChange={(value) => update((next) => { next.story.portraitImage = value; })}
                      folder="site-story"
                      disabled={isDemo}
                    />
                  </div>
                  <StatList
                    title="Credentials"
                    items={draft.story.credentials}
                    onChange={(items) => update((next) => { next.story.credentials = items; })}
                    disabled={isDemo}
                  />
                  <TextListEditor
                    title="Story paragraphs"
                    items={draft.story.closingParagraphs}
                    onChange={(items) => update((next) => { next.story.closingParagraphs = items; })}
                    addLabel="Add paragraph"
                    placeholder="Paragraph copy"
                    disabled={isDemo}
                  />
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Values eyebrow" value={draft.story.valuesEyebrow} onChange={(value) => update((next) => { next.story.valuesEyebrow = value; })} disabled={isDemo} />
                    <Field label="Values heading" value={draft.story.valuesHeading} onChange={(value) => update((next) => { next.story.valuesHeading = value; })} disabled={isDemo} />
                  </div>
                  <StepList
                    title="Story values"
                    items={draft.story.values}
                    onChange={(items) => update((next) => { next.story.values = items; })}
                    disabled={isDemo}
                  />
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Closing eyebrow" value={draft.story.closingEyebrow} onChange={(value) => update((next) => { next.story.closingEyebrow = value; })} disabled={isDemo} />
                    <Field label="Closing heading" value={draft.story.closingHeading} onChange={(value) => update((next) => { next.story.closingHeading = value; })} disabled={isDemo} />
                    <Field label="Closing button 1" value={draft.story.closingPrimary} onChange={(value) => update((next) => { next.story.closingPrimary = value; })} disabled={isDemo} />
                    <Field label="Closing button 2" value={draft.story.closingSecondary} onChange={(value) => update((next) => { next.story.closingSecondary = value; })} disabled={isDemo} />
                  </div>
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
                  <SectionHeader eyebrow="01 — Training" title="Hero & calendar copy" />
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Eyebrow" value={draft.training.eyebrow} onChange={(value) => update((next) => { next.training.eyebrow = value; })} disabled={isDemo} />
                    <Field label="Heading" value={draft.training.heading} onChange={(value) => update((next) => { next.training.heading = value; })} disabled={isDemo} />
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
                    <Field label="Packages eyebrow" value={draft.training.packagesEyebrow} onChange={(value) => update((next) => { next.training.packagesEyebrow = value; })} disabled={isDemo} />
                    <Field label="Packages heading" value={draft.training.packagesHeading} onChange={(value) => update((next) => { next.training.packagesHeading = value; })} disabled={isDemo} />
                    <div className="md:col-span-2">
                      <Field label="Packages body" value={draft.training.packagesBody} textarea onChange={(value) => update((next) => { next.training.packagesBody = value; })} disabled={isDemo} />
                    </div>
                  </div>

                  <SectionHeader eyebrow="03 — Deposit" title="₹299 policy copy" />
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Deposit section label" value={draft.training.depositTitle} onChange={(value) => update((next) => { next.training.depositTitle = value; })} disabled={isDemo} />
                    <div className="md:col-span-2">
                      <Field label="Deposit note" value={draft.training.depositNote} textarea onChange={(value) => update((next) => { next.training.depositNote = value; })} disabled={isDemo} />
                    </div>
                  </div>
                  <p className="border border-dashed border-white/15 px-4 py-3 text-[10px] leading-relaxed text-white/35">
                    The consultation fee itself is fixed at ₹299 by the server. Only the explanatory copy is editable.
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
