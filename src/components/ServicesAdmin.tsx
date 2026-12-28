'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit2,
  Inbox,
  Loader2,
  Mail,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { ServiceInquiry } from '../types';
import { useToast } from './ToastProvider';
import { LoadingLabel, SkeletonRows } from './Skeleton';
import SmartImage from './SmartImage';

type FieldType = 'text' | 'number' | 'textarea';

interface FieldConfig {
  key: string;
  label: string;
  type: FieldType;
  placeholder?: string;
}

interface CatalogConfig {
  table: 'coaching_plans' | 'consultations' | 'courses';
  title: string;
  subtitle: string;
  fields: FieldConfig[];
}

const CATALOGS: CatalogConfig[] = [
  {
    table: 'coaching_plans',
    title: 'Coaching tiers',
    subtitle: '1 / 3 / 6 month plans',
    fields: [
      { key: 'title', label: 'Title', type: 'text' },
      { key: 'price', label: 'Price (₹)', type: 'number' },
      { key: 'duration_months', label: 'Duration (months)', type: 'number' },
      { key: 'badge', label: 'Badge', type: 'text' },
      { key: 'image', label: 'Image URL', type: 'text' },
      { key: 'description', label: 'Description', type: 'textarea' },
    ],
  },
  {
    table: 'consultations',
    title: 'Consultations',
    subtitle: 'Single sessions',
    fields: [
      { key: 'title', label: 'Title', type: 'text' },
      { key: 'price', label: 'Price (₹)', type: 'number' },
      { key: 'duration', label: 'Duration', type: 'text', placeholder: '45 min' },
      { key: 'image', label: 'Image URL', type: 'text' },
      { key: 'description', label: 'Description', type: 'textarea' },
    ],
  },
  {
    table: 'courses',
    title: 'Courses',
    subtitle: 'Video programmes',
    fields: [
      { key: 'title', label: 'Title', type: 'text' },
      { key: 'price', label: 'Price (₹)', type: 'number' },
      { key: 'tag', label: 'Tag', type: 'text' },
      { key: 'image', label: 'Image URL', type: 'text' },
      { key: 'description', label: 'Description', type: 'textarea' },
    ],
  },
];

const inputClass =
  'w-full border border-white/15 bg-[#080808] px-3.5 py-3 font-sans text-sm text-white placeholder:text-white/60 focus:border-white focus:outline-none';

const labelClass =
  'mb-1.5 block admin-caption font-semibold uppercase tracking-[0.07em] text-white/75';

function formatDate(value: string): string {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value.slice(0, 10);
  return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function CatalogManager({ config, isDemo }: { config: CatalogConfig; isDemo: boolean }) {
  const { toast, confirm } = useToast();
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(!isDemo);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');

  const refresh = async () => {
    if (isDemo) {
      setRows([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from(config.table)
      .select('*')
      .order('price', { ascending: true });
    setLoading(false);
    if (error) {
      console.error(`${config.table} fetch failed:`, error);
      toast('This catalog could not be loaded.', 'error');
      return;
    }
    setRows((data ?? []) as Array<Record<string, unknown>>);
  };

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.table, isDemo]);

  const startAdd = () => {
    setEditingId('new');
    setForm({});
  };

  const startEdit = (row: Record<string, unknown>) => {
    setEditingId(String(row.id));
    const next: Record<string, string> = {};
    for (const field of config.fields) {
      const value = row[field.key];
      next[field.key] = value === null || value === undefined ? '' : String(value);
    }
    setForm(next);
  };

  const closeForm = () => {
    setEditingId(null);
    setForm({});
  };

  const handleSave = async () => {
    const title = form.title?.trim();
    const price = Number(form.price);
    if (!title || !Number.isFinite(price) || price < 0) {
      toast('Title and a valid price are required.', 'error');
      return;
    }

    const payload: Record<string, unknown> = { title, price };
    for (const field of config.fields) {
      if (field.key === 'title' || field.key === 'price') continue;
      const raw = form[field.key]?.trim();
      if (!raw) {
        payload[field.key] = null;
      } else if (field.type === 'number') {
        const num = Number(raw);
        if (!Number.isFinite(num)) {
          toast(`${field.label} must be a number.`, 'error');
          return;
        }
        payload[field.key] = num;
      } else {
        payload[field.key] = raw;
      }
    }

    if (isDemo) {
      toast('Demo mode: changes are not saved. Connect Supabase to edit this catalog.', 'warning');
      return;
    }

    setSaving(true);
    const { error } = editingId === 'new'
      ? await supabase.from(config.table).insert({ id: `${config.table.slice(0, 4)}-${Date.now()}`, ...payload })
      : await supabase.from(config.table).update(payload).eq('id', editingId);
    setSaving(false);

    if (error) {
      console.error(`${config.table} save failed:`, error);
      toast('Save failed. Please try again.', 'error');
      return;
    }
    closeForm();
    toast('Saved.', 'success');
    void refresh();
  };

  const handleDelete = async (id: string) => {
    const ok = await confirm('Delete this entry? This cannot be undone.');
    if (!ok) return;
    if (isDemo) {
      toast('Demo mode: changes are not saved.', 'warning');
      return;
    }
    const { error } = await supabase.from(config.table).delete().eq('id', id);
    if (error) {
      toast('Delete failed. Please try again.', 'error');
      return;
    }
    toast('Deleted.', 'success');
    void refresh();
  };

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return rows;
    return rows.filter((row) => String(row.title ?? '').toLowerCase().includes(query));
  }, [rows, search]);

  return (
    <section className="border border-white/10 bg-[#0b0b0b]">
      <div className="flex flex-col gap-4 border-b border-white/10 p-5 md:flex-row md:items-end md:justify-between md:p-7">
        <div>
          <p className="admin-caption font-semibold uppercase tracking-[0.07em] text-white/75">
            Catalog
          </p>
          <h3 className="mt-2 font-serif text-2xl">{config.title}</h3>
          <p className="mt-1 text-xs text-white/75">{config.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[180px] flex-1 md:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/75" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search titles"
              className="w-full border border-white/15 bg-[#080808] py-2.5 pl-9 pr-3 text-xs text-white placeholder:text-white/60 focus:border-white focus:outline-none"
            />
          </div>
          {editingId === null && (
            <button
              onClick={startAdd}
              className="inline-flex items-center gap-2 bg-white px-4 py-2.5 admin-caption font-bold uppercase tracking-[0.07em] text-[#080808] transition-colors hover:bg-[#d4d4d4]"
            >
              <Plus className="h-3.5 w-3.5" /> New entry
            </button>
          )}
        </div>
      </div>

      {isDemo && (
        <p className="border-b border-dashed border-white/15 px-5 py-3 admin-caption leading-relaxed text-white/75 md:px-7">
          Sample mode: catalog changes are read-only until Supabase is connected.
        </p>
      )}

      {editingId !== null && (
        <div className="border-b border-white/10 bg-white/[0.02] p-5 md:p-7">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <p className="admin-caption font-semibold uppercase tracking-[0.2em] text-white/75">
                {editingId === 'new' ? 'New entry' : 'Edit entry'}
              </p>
              <h4 className="mt-1 font-serif text-xl">{config.title}</h4>
            </div>
            <button onClick={closeForm} className="text-white/75 transition-colors hover:text-white" aria-label="Close form">
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {config.fields.map((field) => (
              <label key={field.key} className={field.type === 'textarea' ? 'md:col-span-2' : ''}>
                <span className={labelClass}>{field.label}</span>
                {field.type === 'textarea' ? (
                  <textarea
                    value={form[field.key] ?? ''}
                    rows={3}
                    onChange={(event) => setForm({ ...form, [field.key]: event.target.value })}
                    className={`${inputClass} resize-none`}
                  />
                ) : (
                  <input
                    type={field.type === 'number' ? 'number' : 'text'}
                    value={form[field.key] ?? ''}
                    placeholder={field.placeholder}
                    onChange={(event) => setForm({ ...form, [field.key]: event.target.value })}
                    className={inputClass}
                  />
                )}
              </label>
            ))}
          </div>
          {form.image && (
            <div className="mt-4 flex items-center gap-3 border border-white/10 bg-[#080808] p-3">
              <SmartImage src={form.image} alt="" className="h-12 w-16 object-cover" />
              <span className="admin-caption uppercase tracking-[0.07em] text-white/75">Image preview</span>
            </div>
          )}
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <button
              onClick={() => void handleSave()}
              disabled={saving}
              className="inline-flex flex-1 items-center justify-center gap-2 bg-white px-4 py-3 admin-caption font-bold uppercase tracking-[0.07em] text-[#080808] transition-colors hover:bg-[#d4d4d4] disabled:opacity-40"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Save entry
            </button>
            <button
              onClick={closeForm}
              className="inline-flex flex-1 items-center justify-center gap-2 border border-white/15 px-4 py-3 admin-caption font-bold uppercase tracking-[0.07em] text-white/75 transition-colors hover:border-white hover:text-white"
            >
              <X className="h-3.5 w-3.5" /> Cancel
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="p-4" aria-busy="true">
          <LoadingLabel label="Loading service catalog" />
          <SkeletonRows rows={4} rowClassName="h-16" />
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="px-6 py-16 text-center">
          <Inbox className="mx-auto h-7 w-7 text-white/75" />
          <p className="mt-4 font-serif text-xl text-white/75">
            {search ? 'No entries match that search.' : 'No entries yet.'}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-white/10">
          {filteredRows.map((row) => {
            const image = typeof row.image === 'string' ? row.image : '';
            const duration =
              typeof row.duration_months === 'number'
                ? `${row.duration_months} months`
                : typeof row.duration === 'string'
                  ? row.duration
                  : '';
            return (
              <div key={String(row.id)} className="flex items-center gap-3 p-4 md:px-7">
                {image ? (
                  <SmartImage src={image} alt="" className="h-12 w-14 flex-none object-cover" />
                ) : (
                  <div className="flex h-12 w-14 flex-none items-center justify-center border border-white/10 admin-caption uppercase tracking-[0.07em] text-white/75">
                    No image
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <span className="block break-words text-sm font-medium text-white">
                    {String(row.title ?? '')}
                  </span>
                  <span className="mt-0.5 block font-mono admin-caption text-white/75">
                    ₹{Number(row.price ?? 0).toLocaleString('en-IN')}
                    {duration ? ` · ${duration}` : ''}
                  </span>
                </div>
                <button
                  onClick={() => startEdit(row)}
                  aria-label="Edit entry"
                  className="flex h-9 w-9 items-center justify-center border border-white/10 text-white/75 transition-colors hover:border-white/40 hover:text-white"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => void handleDelete(String(row.id))}
                  aria-label="Delete entry"
                  className="flex h-9 w-9 items-center justify-center border border-white/10 text-white/75 transition-colors hover:border-white/40 hover:text-white"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default function ServicesAdmin({ isDemo = false }: { isDemo?: boolean }) {
  const { toast, confirm } = useToast();
  const [inquiries, setInquiries] = useState<ServiceInquiry[]>([]);
  const [loading, setLoading] = useState(!isDemo);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'new' | 'replied'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const refreshInquiries = async () => {
    if (isDemo) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from('inquiries')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);
    setLoading(false);
    if (error) {
      console.error('Inquiries fetch failed:', error);
      toast('Service inquiries could not be loaded.', 'error');
      return;
    }
    setInquiries((data ?? []) as ServiceInquiry[]);
  };

  useEffect(() => {
    void refreshInquiries();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDemo]);

  const handleStatus = async (inquiry: ServiceInquiry) => {
    if (isDemo) {
      toast('Demo mode: changes are not saved.', 'warning');
      return;
    }
    const next = inquiry.status === 'new' ? 'replied' : 'new';
    setBusyId(inquiry.id);
    const { error } = await supabase.from('inquiries').update({ status: next }).eq('id', inquiry.id);
    setBusyId(null);
    if (error) {
      toast('Update failed. Please try again.', 'error');
      return;
    }
    toast(`Inquiry marked ${next}.`, 'success');
    void refreshInquiries();
  };

  const handleDeleteInquiry = async (id: string) => {
    const ok = await confirm('Delete this inquiry?');
    if (!ok) return;
    if (isDemo) {
      toast('Demo mode: changes are not saved.', 'warning');
      return;
    }
    const { error } = await supabase.from('inquiries').delete().eq('id', id);
    if (error) {
      toast('Delete failed. Please try again.', 'error');
      return;
    }
    toast('Inquiry removed.', 'success');
    void refreshInquiries();
  };

  const filteredInquiries = useMemo(() => {
    const query = search.trim().toLowerCase();
    return inquiries.filter((inquiry) => {
      if (statusFilter !== 'all' && inquiry.status !== statusFilter) return false;
      if (!query) return true;
      return [inquiry.name, inquiry.email, inquiry.service, inquiry.message, inquiry.budget]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));
    });
  }, [inquiries, search, statusFilter]);

  const newCount = inquiries.filter((inquiry) => inquiry.status === 'new').length;

  return (
    <div className="space-y-8">
      <section className="border border-white/10 bg-[#0b0b0b]">
        <div className="flex flex-col gap-4 border-b border-white/10 p-5 md:flex-row md:items-end md:justify-between md:p-7">
          <div>
            <p className="admin-caption font-semibold uppercase tracking-[0.07em] text-white/75">
              Inbound
            </p>
            <h3 className="mt-2 font-serif text-2xl">Service inquiries</h3>
            <p className="mt-1 text-xs text-white/75">
              Restaurant, recipe development and custom work. {newCount} awaiting a reply.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['all', `All ${inquiries.length}`],
                ['new', 'New'],
                ['replied', 'Replied'],
              ] as Array<['all' | 'new' | 'replied', string]>
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setStatusFilter(id)}
                className={`border px-3 py-2 admin-caption font-bold uppercase tracking-[0.07em] transition-colors ${
                  statusFilter === id
                    ? 'border-white bg-white text-[#080808]'
                    : 'border-white/15 text-white/75 hover:border-white/40 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
            <button
              onClick={() => void refreshInquiries()}
              className="flex h-9 w-9 items-center justify-center border border-white/15 text-white/75 transition-colors hover:border-white/40 hover:text-white"
              aria-label="Refresh inquiries"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="border-b border-white/10 p-5 md:px-7">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/75" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, email, service or message"
              className="w-full border border-white/15 bg-[#080808] py-3 pl-9 pr-3 text-xs text-white placeholder:text-white/60 focus:border-white focus:outline-none"
            />
          </div>
        </div>

        {isDemo && (
          <p className="border-b border-dashed border-white/15 px-5 py-3 admin-caption leading-relaxed text-white/75 md:px-7">
            Sample mode: inquiries and catalog changes are read-only until Supabase is connected.
          </p>
        )}

        {loading ? (
          <div className="p-4" aria-busy="true">
            <LoadingLabel label="Loading inquiries" />
            <SkeletonRows rows={4} rowClassName="h-16" />
          </div>
        ) : filteredInquiries.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Inbox className="mx-auto h-7 w-7 text-white/75" />
            <p className="mt-4 font-serif text-xl text-white/75">
              {search || statusFilter !== 'all' ? 'No inquiries match this view.' : 'No inquiries yet.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/10">
            {filteredInquiries.map((inquiry) => (
              <article key={inquiry.id} className="p-5 md:px-7">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-serif text-xl">{inquiry.name}</h4>
                      <span className="border border-white/15 px-2 py-0.5 admin-caption uppercase tracking-[0.07em] text-white/75">
                        {inquiry.service}
                      </span>
                      <span
                        className={`px-2 py-0.5 admin-caption font-bold uppercase tracking-[0.07em] ${
                          inquiry.status === 'new'
                            ? 'bg-white text-[#080808]'
                            : 'border border-white/20 text-white/75'
                        }`}
                      >
                        {inquiry.status}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-white/75">
                      <a href={`mailto:${inquiry.email}`} className="inline-flex items-center gap-1.5 hover:text-white">
                        <Mail className="h-3 w-3" /> {inquiry.email}
                      </a>
                      {inquiry.budget && <span>Budget: {inquiry.budget}</span>}
                      <span>{formatDate(inquiry.created_at)}</span>
                    </div>
                    {inquiry.message && (
                      <p className="mt-3 max-w-2xl text-[12px] leading-relaxed text-white/75">
                        {inquiry.message}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-shrink-0 flex-wrap gap-2">
                    <button
                      onClick={() => void handleStatus(inquiry)}
                      disabled={busyId === inquiry.id}
                      className="inline-flex items-center gap-2 border border-white/20 px-4 py-2.5 admin-caption font-bold uppercase tracking-[0.07em] text-white/75 transition-colors hover:border-white hover:text-white disabled:opacity-40"
                    >
                      {busyId === inquiry.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      {inquiry.status === 'new' ? 'Mark replied' : 'Reopen'}
                    </button>
                    <button
                      onClick={() => void handleDeleteInquiry(inquiry.id)}
                      className="inline-flex items-center gap-2 border border-white/10 px-3 py-2.5 admin-caption font-bold uppercase tracking-[0.07em] text-white/75 transition-colors hover:border-white/40 hover:text-white"
                      aria-label="Delete inquiry"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {CATALOGS.map((config) => (
        <CatalogManager key={config.table} config={config} isDemo={isDemo} />
      ))}
    </div>
  );
}
