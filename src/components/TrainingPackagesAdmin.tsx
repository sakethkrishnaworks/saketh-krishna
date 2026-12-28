'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Edit2,
  ImagePlus,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { TrainingPackage } from '../types';
import {
  TRAINING_PACKAGES,
  normalizeTrainingPackage,
} from '../lib/training';
import { supabase } from '../lib/supabase';
import { useToast } from './ToastProvider';
import { LoadingLabel, SkeletonRows } from './Skeleton';
import ImageUploadField from './ImageUploadField';
import SmartImage from './SmartImage';

interface TrainingPackagesAdminProps {
  isDemo: boolean;
}

interface PackageForm {
  title: string;
  tagline: string;
  duration: string;
  sessions: string;
  format: string;
  description: string;
  features: string;
  badge: string;
  popular: boolean;
  image: string;
  sortOrder: string;
}

const EMPTY_FORM: PackageForm = {
  title: '',
  tagline: '',
  duration: '',
  sessions: '',
  format: '',
  description: '',
  features: '',
  badge: '',
  popular: false,
  image: '',
  sortOrder: '0',
};

const inputClass =
  'w-full border border-white/15 bg-[#080808] px-3.5 py-3 font-sans text-sm text-white placeholder:text-white/60 focus:border-white focus:outline-none';
const labelClass =
  'mb-1.5 block admin-caption font-semibold uppercase tracking-[0.07em] text-white/75';

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || `package-${Date.now()}`
  );
}

export default function TrainingPackagesAdmin({ isDemo }: TrainingPackagesAdminProps) {
  const { toast, confirm } = useToast();
  const [rows, setRows] = useState<TrainingPackage[]>([]);
  const [loading, setLoading] = useState(!isDemo);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<PackageForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const refresh = async () => {
    if (isDemo) {
      setRows(TRAINING_PACKAGES);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from('training_packages')
      .select('*')
      .order('sort_order', { ascending: true });
    setLoading(false);
    if (error) {
      console.error('Training packages fetch failed:', error);
      setRows(TRAINING_PACKAGES);
      return;
    }
    setRows(data?.length ? data.map(normalizeTrainingPackage) : TRAINING_PACKAGES);
  };

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDemo]);

  const usingBundled = useMemo(
    () =>
      rows.length > 0 &&
      rows.every((row) => TRAINING_PACKAGES.some((entry) => entry.id === row.id)),
    [rows]
  );

  const startAdd = () => {
    setEditingId('new');
    setForm(EMPTY_FORM);
  };

  const startEdit = (row: TrainingPackage) => {
    setEditingId(row.id);
    setForm({
      title: row.title,
      tagline: row.tagline,
      duration: row.duration,
      sessions: row.sessions,
      format: row.format,
      description: row.description,
      features: (row.features ?? []).join('\n'),
      badge: row.badge ?? '',
      popular: Boolean(row.popular),
      image: row.image ?? '',
      sortOrder: String(row.sortOrder ?? 0),
    });
  };

  const closeForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
  };

  const handleSave = async () => {
    if (isDemo) {
      toast('Demo mode: packages are read-only until Supabase is connected.', 'warning');
      return;
    }
    if (!form.title.trim()) {
      toast('A package title is required.', 'error');
      return;
    }

    const payload = {
      title: form.title.trim(),
      tagline: form.tagline.trim(),
      duration: form.duration.trim(),
      sessions: form.sessions.trim(),
      format: form.format.trim(),
      description: form.description.trim(),
      features: form.features
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      badge: form.badge.trim() || null,
      popular: form.popular,
      image: form.image.trim() || null,
      sort_order: Number.isFinite(Number(form.sortOrder)) ? Number(form.sortOrder) : 0,
      updated_at: new Date().toISOString(),
    };

    setSaving(true);
    const { error } =
      editingId === 'new'
        ? await supabase
            .from('training_packages')
            .insert({ id: slugify(form.title), ...payload })
        : await supabase.from('training_packages').update(payload).eq('id', editingId);
    setSaving(false);

    if (error) {
      console.error('Training package save failed:', error);
      toast(error.message.includes('duplicate') ? 'That package id already exists.' : 'Save failed.', 'error');
      return;
    }
    closeForm();
    toast('Training package saved.', 'success');
    await refresh();
  };

  const handleDelete = async (row: TrainingPackage) => {
    const ok = await confirm(`Delete the "${row.title}" training package? Existing bookings keep their snapshot.`);
    if (!ok) return;
    if (isDemo) {
      toast('Demo mode: changes are not saved.', 'warning');
      return;
    }
    const { error } = await supabase.from('training_packages').delete().eq('id', row.id);
    if (error) {
      toast('Delete failed.', 'error');
      return;
    }
    toast('Package deleted.', 'success');
    await refresh();
  };

  const seedBundled = async () => {
    if (isDemo) {
      toast('Demo mode: connect Supabase to seed the catalog.', 'warning');
      return;
    }
    setSeeding(true);
    const { error } = await supabase.from('training_packages').upsert(
      TRAINING_PACKAGES.map((pkg, index) => ({
        id: pkg.id,
        title: pkg.title,
        tagline: pkg.tagline,
        duration: pkg.duration,
        sessions: pkg.sessions,
        format: pkg.format,
        description: pkg.description,
        features: pkg.features,
        badge: pkg.badge ?? null,
        popular: Boolean(pkg.popular),
        image: pkg.image ?? null,
        sort_order: index,
        updated_at: new Date().toISOString(),
      })),
      { onConflict: 'id' }
    );
    setSeeding(false);
    if (error) {
      toast('Could not import the bundled packages.', 'error');
      return;
    }
    toast('Bundled packages imported. Edit them below.', 'success');
    await refresh();
  };

  return (
    <section className="border border-white/10 bg-[#0b0b0b]">
      <div className="flex flex-col gap-4 border-b border-white/10 p-5 md:flex-row md:items-end md:justify-between md:p-7">
        <div>
          <p className="admin-caption font-semibold uppercase tracking-[0.07em] text-white/75">
            Training catalog
          </p>
          <h2 className="mt-2 font-serif text-2xl md:text-3xl">Packages & images</h2>
          <p className="mt-2 max-w-xl text-xs leading-relaxed text-white/75">
            Create, reorder, reword and re-image the programs shown on the public training page.
            Existing bookings keep the package title they were purchased with.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!isDemo && usingBundled && (
            <button
              onClick={() => void seedBundled()}
              disabled={seeding}
              className="inline-flex items-center gap-2 border border-white/20 px-4 py-2.5 admin-caption font-bold uppercase tracking-[0.07em] text-white/75 transition-colors hover:border-white hover:text-white disabled:opacity-40"
            >
              {seeding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Layers className="h-3.5 w-3.5" />}
              Import bundled
            </button>
          )}
          <button
            onClick={() => void refresh()}
            className="flex h-9 w-9 items-center justify-center border border-white/15 text-white/75 transition-colors hover:border-white/40 hover:text-white"
            aria-label="Refresh training packages"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          {editingId === null && (
            <button
              onClick={startAdd}
              className="inline-flex items-center gap-2 bg-white px-4 py-2.5 admin-caption font-bold uppercase tracking-[0.07em] text-[#080808] transition-colors hover:bg-[#d4d4d4]"
            >
              <Plus className="h-3.5 w-3.5" /> New package
            </button>
          )}
        </div>
      </div>

      {isDemo && (
        <p className="border-b border-dashed border-white/15 px-5 py-3 admin-caption leading-relaxed text-white/75 md:px-7">
          Sample mode: package editing unlocks when Supabase is connected.
        </p>
      )}

      {editingId !== null && (
        <div className="border-b border-white/10 bg-white/[0.02] p-5 md:p-7">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <p className="admin-caption font-semibold uppercase tracking-[0.2em] text-white/75">
                {editingId === 'new' ? 'New package' : `Editing ${editingId}`}
              </p>
              <h3 className="mt-1 font-serif text-xl">{form.title || 'Untitled package'}</h3>
            </div>
            <button
              onClick={closeForm}
              className="text-white/75 transition-colors hover:text-white"
              aria-label="Close package form"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label>
              <span className={labelClass}>Title</span>
              <input
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
                className={inputClass}
                placeholder="Foundation"
              />
            </label>
            <label>
              <span className={labelClass}>Tagline</span>
              <input
                value={form.tagline}
                onChange={(event) => setForm({ ...form, tagline: event.target.value })}
                className={inputClass}
                placeholder="Build the base."
              />
            </label>
            <label>
              <span className={labelClass}>Duration</span>
              <input
                value={form.duration}
                onChange={(event) => setForm({ ...form, duration: event.target.value })}
                className={inputClass}
                placeholder="4 weeks"
              />
            </label>
            <label>
              <span className={labelClass}>Sessions</span>
              <input
                value={form.sessions}
                onChange={(event) => setForm({ ...form, sessions: event.target.value })}
                className={inputClass}
                placeholder="2 sessions / week"
              />
            </label>
            <label>
              <span className={labelClass}>Format</span>
              <input
                value={form.format}
                onChange={(event) => setForm({ ...form, format: event.target.value })}
                className={inputClass}
                placeholder="1:1 · online or in person"
              />
            </label>
            <label>
              <span className={labelClass}>Badge</span>
              <input
                value={form.badge}
                onChange={(event) => setForm({ ...form, badge: event.target.value })}
                className={inputClass}
                placeholder="Most popular"
              />
            </label>
            <label className="md:col-span-2">
              <span className={labelClass}>Description</span>
              <textarea
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                rows={3}
                className={`${inputClass} resize-none`}
              />
            </label>
            <label className="md:col-span-2">
              <span className={labelClass}>Features · one per line</span>
              <textarea
                value={form.features}
                onChange={(event) => setForm({ ...form, features: event.target.value })}
                rows={5}
                className={`${inputClass} resize-none`}
              />
            </label>
            <div className="md:col-span-2">
              <ImageUploadField
                label="Package image"
                value={form.image}
                onChange={(value) => setForm({ ...form, image: value })}
                folder="training-packages"
                help="Shown on the public package card. Uploads are made public through Google Drive."
                disabled={isDemo}
              />
            </div>
            <label>
              <span className={labelClass}>Sort order</span>
              <input
                type="number"
                value={form.sortOrder}
                onChange={(event) => setForm({ ...form, sortOrder: event.target.value })}
                className={inputClass}
              />
            </label>
            <label className="flex items-end pb-2">
              <span className="inline-flex cursor-pointer items-center gap-3 admin-caption font-semibold uppercase tracking-[0.07em] text-white/75">
                <input
                  type="checkbox"
                  checked={form.popular}
                  onChange={(event) => setForm({ ...form, popular: event.target.checked })}
                  className="h-4 w-4 accent-white"
                />
                Mark as popular
              </span>
            </label>
          </div>

          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <button
              onClick={() => void handleSave()}
              disabled={saving || isDemo}
              className="inline-flex flex-1 items-center justify-center gap-2 bg-white px-4 py-3 admin-caption font-bold uppercase tracking-[0.07em] text-[#080808] transition-colors hover:bg-[#d4d4d4] disabled:opacity-40"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Save package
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
          <LoadingLabel label="Loading training packages" />
          <SkeletonRows rows={4} rowClassName="h-20" />
        </div>
      ) : rows.length === 0 ? (
        <div className="py-14 text-center">
          <ImagePlus className="mx-auto h-7 w-7 text-white/75" />
          <p className="mt-4 font-serif text-xl text-white/75">No training packages yet.</p>
          <p className="mt-2 text-xs text-white/75">Create one, or import the bundled catalog above.</p>
        </div>
      ) : (
        <div className="divide-y divide-white/10">
          {rows.map((row) => (
            <article
              key={row.id}
              className="flex flex-col gap-4 p-4 md:flex-row md:items-center md:px-6"
            >
              <div className="flex min-w-0 flex-1 items-center gap-4">
                <div className="h-16 w-20 flex-none overflow-hidden border border-white/10 bg-[#080808]">
                  {row.image ? (
                    <SmartImage src={row.image} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center admin-caption uppercase tracking-[0.07em] text-white/75">
                      No image
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-serif text-lg text-white">{row.title}</h3>
                    {row.popular && (
                      <span className="inline-flex items-center gap-1 border border-white/20 px-2 py-0.5 admin-caption font-bold uppercase tracking-[0.07em] text-white/75">
                        <Star className="h-2.5 w-2.5" /> Popular
                      </span>
                    )}
                    {row.badge && (
                      <span className="border border-white/10 px-2 py-0.5 admin-caption uppercase tracking-[0.07em] text-white/75">
                        {row.badge}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-white/75">
                    {[row.duration, row.sessions, row.format].filter(Boolean).join(' · ') || 'No details'}
                  </p>
                  <p className="mt-1 font-mono admin-caption uppercase tracking-[0.07em] text-white/75">
                    {row.id} · sort {row.sortOrder ?? 0}
                  </p>
                </div>
              </div>
              <div className="flex flex-none items-center gap-2">
                <button
                  onClick={() => startEdit(row)}
                  className="inline-flex items-center gap-2 border border-white/15 px-3 py-2 admin-caption font-bold uppercase tracking-[0.07em] text-white/75 transition-colors hover:border-white hover:text-white"
                >
                  <Edit2 className="h-3 w-3" /> Edit
                </button>
                <button
                  onClick={() => void handleDelete(row)}
                  disabled={isDemo}
                  className="inline-flex h-8 w-8 items-center justify-center border border-white/15 text-white/75 transition-colors hover:border-white/50 hover:text-white disabled:opacity-30"
                  aria-label={`Delete ${row.title}`}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
