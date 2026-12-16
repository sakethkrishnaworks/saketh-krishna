'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Copy,
  DollarSign,
  Download,
  Dumbbell,
  Edit2,
  ExternalLink,
  FileText,
  Home,
  LayoutDashboard,
  Loader2,
  LogOut,
  Mail,
  Package,
  Phone,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings as SettingsIcon,
  ShieldCheck,
  ShoppingBag,
  Star,
  Trash2,
  TrendingUp,
  Upload,
  UserX,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  ActiveTab,
  Cookbook,
  DietPlan,
  EventSession,
  PurchaseRecord,
  Subscriber,
  TrainingBooking,
} from '../types';
import { supabase } from '../lib/supabase';
import { authedFetch, getAuthToken } from '../lib/api';
import { useToast } from './ToastProvider';
import BrandMark from './BrandMark';
import SmartImage from './SmartImage';
import { LoadingLabel, Skeleton, SkeletonRows } from './Skeleton';
import MembersAdmin from './MembersAdmin';
import ServicesAdmin from './ServicesAdmin';
import TrainingAdmin from './TrainingAdmin';
import SiteContentAdmin from './SiteContentAdmin';
import {
  TRAINING_UPDATED_EVENT,
  countUnseenDemoBookings,
  formatTrainingDate,
  formatTrainingTime,
  getDemoBookings,
  normalizeTrainingBooking,
  toLocalDateString,
} from '../lib/training';
import { User } from '@supabase/supabase-js';

type AdminSection =
  | 'members'
  | 'overview'
  | 'content'
  | 'cookbooks'
  | 'training'
  | 'dietPlans'
  | 'schedules'
  | 'services'
  | 'subscribers'
  | 'settings';

interface AdminNavItem {
  id: AdminSection;
  label: string;
  description: string;
  icon: React.ElementType;
}

const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { id: 'members', label: 'Members', description: 'Dashboard access & private progress', icon: Users },
  { id: 'overview', label: 'Overview', description: 'Revenue, orders & signals', icon: LayoutDashboard },
  { id: 'content', label: 'Site content', description: 'Pages, copy & imagery', icon: FileText },
  { id: 'cookbooks', label: 'Cookbooks', description: 'Catalog & PDF delivery', icon: BookOpen },
  { id: 'training', label: 'Training', description: 'Consultations & paid discovery calls', icon: Dumbbell },
  { id: 'dietPlans', label: 'Coaching plans', description: 'Diet plan catalog', icon: Star },
  { id: 'schedules', label: 'Service catalog', description: 'Workshops & events', icon: CalendarDays },
  { id: 'services', label: 'Services', description: 'Tiers, sessions & inquiries', icon: Briefcase },
  { id: 'subscribers', label: 'Subscribers', description: 'Mailing list ledger', icon: Mail },
  { id: 'settings', label: 'System', description: 'Integrations & environment', icon: SettingsIcon },
];

const SECTION_META: Record<AdminSection, { title: string; description: string }> = {
  members: { title: 'Member dashboards', description: 'Activate client programs after consultation and review their private weight and photo journals.' },
  overview: {
    title: 'Control room',
    description: 'Revenue, orders, consultations and the signals that need attention.',
  },
  content: {
    title: 'Site content',
    description: 'Edit public copy, imagery, testimonials and FAQs with full publish control.',
  },
  cookbooks: {
    title: 'Cookbook catalog',
    description: 'Publish titles, pricing, cover art and protected PDF delivery.',
  },
  training: {
    title: 'Training & deposits',
    description: 'Publish consultation availability, track bookings and settle deposits.',
  },
  dietPlans: {
    title: 'Coaching plans',
    description: 'Manage the nutrition plans sold through the coaching catalog.',
  },
  schedules: {
    title: 'Service catalog',
    description: 'Workshops, events and sessions shown across the site.',
  },
  services: {
    title: 'Services & inquiries',
    description: 'Coaching tiers, consultations, courses and inbound service work.',
  },
  subscribers: {
    title: 'Marketing ledger',
    description: 'Search, segment and export the mailing list.',
  },
  settings: {
    title: 'System status',
    description: 'Integration health, gateway endpoints and environment details.',
  },
};

const inputClass =
  'w-full border border-white/15 bg-[#080808] px-3.5 py-3 font-sans text-sm text-white placeholder:text-white/25 focus:border-white focus:outline-none';
const labelClass =
  'mb-1.5 block text-[9px] font-semibold uppercase tracking-[0.18em] text-white/45';
const primaryButton =
  'inline-flex items-center justify-center gap-2 bg-white px-4 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#080808] transition-colors hover:bg-[#d4d4d4] disabled:cursor-not-allowed disabled:opacity-40';
const ghostButton =
  'inline-flex items-center justify-center gap-2 border border-white/15 px-4 py-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white/55 transition-colors hover:border-white hover:text-white disabled:cursor-not-allowed disabled:opacity-40';

function money(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

function formatOrderDate(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value.slice(0, 10);
  return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function purchaseStatusClasses(status: string): string {
  if (status === 'paid') return 'border-white bg-white text-[#080808]';
  if (status === 'refunded') return 'border-white/20 text-white/50';
  return 'border-dashed border-white/25 text-white/55';
}

function MetricCard({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value: string;
  hint: string;
  icon: React.ElementType;
}) {
  return (
    <div className="bg-[#080808] p-5 md:p-6">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[9px] uppercase tracking-[0.18em] text-white/35">{label}</p>
        <Icon className="h-4 w-4 text-white/25" />
      </div>
      <p className="mt-4 font-serif text-3xl leading-none md:text-4xl">{value}</p>
      <p className="mt-2 text-[9px] leading-relaxed text-white/30">{hint}</p>
    </div>
  );
}

type TrendMetric = 'revenue' | 'sales';

interface TrendPoint {
  name: string;
  revenue: number;
  sales: number;
}

function compactValue(value: number, metric: TrendMetric): string {
  const formatted =
    value >= 100000
      ? `${(value / 100000).toFixed(value >= 1000000 ? 0 : 1)}L`
      : value >= 1000
        ? `${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}k`
        : String(Math.round(value));
  return metric === 'revenue' ? `₹${formatted}` : formatted;
}

/** Round the chart ceiling to a readable 1 / 2 / 2.5 / 5 × 10ⁿ step. */
function niceCeiling(value: number): number {
  if (value <= 0) return 1;
  const magnitude = Math.pow(10, Math.floor(Math.log10(value)));
  for (const step of [1, 2, 2.5, 5, 10]) {
    const candidate = step * magnitude;
    if (candidate >= value) return candidate;
  }
  return Math.ceil(value / magnitude) * magnitude;
}

/**
 * Lightweight monochrome trend chart.
 *
 * Recharts caused a React 19 "Maximum update depth exceeded" loop inside the
 * admin overview, so this draws the same area/line treatment with plain SVG.
 * Labels and hover affordances are HTML so they stay crisp at any width.
 */
function TrendChart({ data, metric }: { data: TrendPoint[]; metric: TrendMetric }) {
  const [hovered, setHovered] = useState<number | null>(null);

  const width = 720;
  const chartHeight = 224;
  const values = data.map((point) => point[metric]);
  const total = values.reduce((sum, value) => sum + value, 0);
  const max = total > 0 ? niceCeiling(Math.max(...values)) : 4;

  const x = (index: number) =>
    data.length <= 1 ? width / 2 : (index / (data.length - 1)) * width;
  const y = (value: number) => chartHeight - (value / max) * chartHeight;

  const linePath = data
    .map(
      (point, index) =>
        `${index === 0 ? 'M' : 'L'}${x(index).toFixed(2)},${y(point[metric]).toFixed(2)}`
    )
    .join(' ');
  const areaPath = data.length
    ? `${linePath} L${x(data.length - 1).toFixed(2)},${chartHeight} L${x(0).toFixed(2)},${chartHeight} Z`
    : '';

  const gridFractions = [0, 0.25, 0.5, 0.75, 1];
  const labelEvery = data.length <= 8 ? 1 : Math.ceil(data.length / 6);
  const labelIndices = data
    .map((_, index) => index)
    .filter((index) => index % labelEvery === 0 || index === data.length - 1);

  const hoveredPoint = hovered !== null ? data[hovered] : null;
  const hoveredValue = hoveredPoint ? hoveredPoint[metric] : 0;
  const hoveredPercent = hovered !== null ? (x(hovered) / width) * 100 : 0;

  return (
    <div className="flex gap-2">
      <div className="relative w-10 flex-none" style={{ height: chartHeight }}>
        {gridFractions.map((fraction) => (
          <span
            key={fraction}
            className="absolute right-0 -translate-y-1/2 font-mono text-[8px] text-white/30"
            style={{ top: `${(1 - fraction) * 100}%` }}
          >
            {compactValue(max * fraction, metric)}
          </span>
        ))}
      </div>

      <div className="min-w-0 flex-1">
        <div className="relative" style={{ height: chartHeight }}>
          <svg
            viewBox={`0 0 ${width} ${chartHeight}`}
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
            role="img"
            aria-label={`${metric === 'revenue' ? 'Revenue' : 'Orders'} trend`}
          >
            <defs>
              <linearGradient id="admin-trend-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>
            </defs>

            {gridFractions.map((fraction) => (
              <line
                key={fraction}
                x1={0}
                x2={width}
                y1={y(max * fraction)}
                y2={y(max * fraction)}
                stroke="rgba(255,255,255,0.07)"
                strokeDasharray={fraction === 0 ? undefined : '3 4'}
                vectorEffect="non-scaling-stroke"
              />
            ))}

            {areaPath && <path d={areaPath} fill="url(#admin-trend-fill)" />}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke="#ffffff"
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            )}

            {data.map((_, index) => {
              const start = index === 0 ? 0 : (x(index - 1) + x(index)) / 2;
              const end =
                index === data.length - 1 ? width : (x(index) + x(index + 1)) / 2;
              return (
                <rect
                  key={index}
                  x={start}
                  y={0}
                  width={Math.max(0, end - start)}
                  height={chartHeight}
                  fill="transparent"
                  onMouseEnter={() => setHovered(index)}
                  onMouseLeave={() => setHovered(null)}
                />
              );
            })}
          </svg>

          {hoveredPoint && (
            <>
              <span
                className="pointer-events-none absolute bottom-0 top-0 w-px border-l border-dashed border-white/35"
                style={{ left: `${hoveredPercent}%` }}
              />
              <span
                className="pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#080808]"
                style={{
                  left: `${hoveredPercent}%`,
                  top: `${(y(hoveredValue) / chartHeight) * 100}%`,
                }}
              />
            </>
          )}

          {total === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <p className="border border-dashed border-white/20 bg-[#0b0b0b] px-3 py-1.5 text-[8px] uppercase tracking-[0.14em] text-white/35">
                No {metric === 'revenue' ? 'revenue' : 'orders'} in this window
              </p>
            </div>
          )}

          {hoveredPoint && (
            <div
              className="pointer-events-none absolute top-0 z-10 border border-white/15 bg-[#111111] px-2.5 py-1.5"
              style={{
                left: `clamp(3.5rem, ${hoveredPercent}%, calc(100% - 3.5rem))`,
                transform: 'translateX(-50%)',
              }}
            >
              <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-white/40">
                {hoveredPoint.name}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-white">
                {compactValue(hoveredValue, metric)}
              </p>
            </div>
          )}
        </div>

        <div className="relative mt-1.5 h-4">
          {labelIndices.map((index) => (
            <span
              key={index}
              className="absolute top-0 -translate-x-1/2 whitespace-nowrap font-mono text-[8px] uppercase tracking-[0.08em] text-white/30"
              style={{ left: `${(x(index) / width) * 100}%` }}
            >
              {data[index].name}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function StatusChip({ ok, label }: { ok: boolean; label?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 border px-2.5 py-1 text-[8px] font-bold uppercase tracking-[0.14em] ${
        ok ? 'border-white/30 text-white' : 'border-dashed border-white/20 text-white/35'
      }`}
    >
      {ok ? <CheckCircle2 className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
      {label ?? (ok ? 'Connected' : 'Missing')}
    </span>
  );
}

interface SchemaCheck {
  table: string;
  status: 'ok' | 'missing' | 'error';
  message?: string;
}

interface AdminStatus {
  schema?: SchemaCheck[];
  missingTables?: string[];
  supabaseUrl: boolean;
  supabaseAnonKey: boolean;
  serviceRole: boolean;
  razorpayKey: boolean;
  razorpaySecret: boolean;
  razorpayMode: 'live' | 'test' | 'unset' | string;
  googleDrive: boolean;
  adminVerification: boolean;
  checkedAt: string;
}

interface AdminDashboardProps {
  cookbooks: Cookbook[];
  events: EventSession[];
  subscribers: Subscriber[];
  dietPlans: DietPlan[];
  purchases: PurchaseRecord[];
  user: User | null | undefined;
  onNavigate?: (tab: ActiveTab) => void;
  onLogout?: () => void;
  onCatalogChanged?: () => void;
  isDemo: boolean;
}

export default function AdminDashboard({
  cookbooks,
  events,
  subscribers,
  dietPlans,
  purchases,
  user,
  onNavigate,
  onLogout,
  onCatalogChanged,
  isDemo,
}: AdminDashboardProps) {
  const { toast, confirm } = useToast();
  const [activeTab, setActiveTab] = useState<AdminSection>('overview');
  const [mobileSection, setMobileSection] = useState<AdminSection | null>(null);
  const [trainingUnseen, setTrainingUnseen] = useState(0);
  const [trainingBookings, setTrainingBookings] = useState<TrainingBooking[]>([]);
  const [trainingLoading, setTrainingLoading] = useState(true);

  const [editingCookbook, setEditingCookbook] = useState<Cookbook | null>(null);
  const [editingEvent, setEditingEvent] = useState<EventSession | null>(null);
  const [editingDietPlan, setEditingDietPlan] = useState<DietPlan | null>(null);
  const [isAddingCookbook, setIsAddingCookbook] = useState(false);
  const [isAddingEvent, setIsAddingEvent] = useState(false);
  const [isAddingDietPlan, setIsAddingDietPlan] = useState(false);

  const [isSavingCookbook, setIsSavingCookbook] = useState(false);
  const [isSavingDietPlan, setIsSavingDietPlan] = useState(false);
  const [isSavingEvent, setIsSavingEvent] = useState(false);

  const [cookbookPdfUrl, setCookbookPdfUrl] = useState('');
  const [isUploadingCookbookPdf, setIsUploadingCookbookPdf] = useState(false);
  const [cookbookPdfUploadProgress, setCookbookPdfUploadProgress] = useState(0);
  const [cookbookImageUrl, setCookbookImageUrl] = useState('');
  const [isUploadingCookbookImage, setIsUploadingCookbookImage] = useState(false);
  const [cookbookImageUploadProgress, setCookbookImageUploadProgress] = useState(0);

  const [cookbookSearch, setCookbookSearch] = useState('');
  const [cookbookCategory, setCookbookCategory] = useState<'all' | Cookbook['category']>('all');
  const [subscriberSearch, setSubscriberSearch] = useState('');
  const [subscriberFilter, setSubscriberFilter] = useState<'all' | 'Active' | 'Unsubscribed'>('all');

  const [activeMetric, setActiveMetric] = useState<'revenue' | 'sales'>('revenue');
  const [chartRange, setChartRange] = useState<7 | 30>(7);
  const [adminStatus, setAdminStatus] = useState<AdminStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusError, setStatusError] = useState('');

  const trainingKnownIds = useRef<Set<string>>(new Set());
  const trainingFirstLoad = useRef(true);
  const activeTabRef = useRef<AdminSection>(activeTab);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  const openSection = (section: AdminSection) => {
    setActiveTab(section);
    setMobileSection(section);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /* ------------------------------------------------------------------ */
  /* Training overview + global new-booking notifications               */
  /* ------------------------------------------------------------------ */

  const loadTraining = useCallback(async () => {
    try {
      let next: TrainingBooking[];
      if (isDemo) {
        next = getDemoBookings();
      } else {
        const { data, error } = await supabase
          .from('training_bookings')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(250);
        if (error) throw error;
        next = (data ?? []).map(normalizeTrainingBooking);
      }

      setTrainingBookings(next);
      setTrainingUnseen(
        next.filter((booking) => !booking.adminSeen && booking.status === 'confirmed').length
      );

      const fresh = next.filter(
        (booking) =>
          booking.status === 'confirmed' && !trainingKnownIds.current.has(booking.id)
      );
      if (
        !trainingFirstLoad.current &&
        fresh.length > 0 &&
        activeTabRef.current !== 'training'
      ) {
        const booking = fresh[0];
        toast(
          `New consultation — ${booking.clientName}, ${formatTrainingDate(booking.date)} at ${formatTrainingTime(booking.time)}.`,
          'success'
        );
      }

      trainingKnownIds.current = new Set(next.map((booking) => booking.id));
      trainingFirstLoad.current = false;
    } catch (err) {
      console.error('Training overview failed to load:', err);
    } finally {
      setTrainingLoading(false);
    }
  }, [isDemo, toast]);

  useEffect(() => {
    void loadTraining();

    if (isDemo) {
      const reload = () => void loadTraining();
      window.addEventListener(TRAINING_UPDATED_EVENT, reload);
      window.addEventListener('storage', reload);
      return () => {
        window.removeEventListener(TRAINING_UPDATED_EVENT, reload);
        window.removeEventListener('storage', reload);
      };
    }

    const channel = supabase
      .channel('admin-training-overview')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'training_bookings' },
        () => void loadTraining()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [isDemo, loadTraining]);

  useEffect(() => {
    if (!isDemo) return;
    setTrainingUnseen(countUnseenDemoBookings());
  }, [isDemo]);

  /* ------------------------------------------------------------------ */
  /* Settings status                                                    */
  /* ------------------------------------------------------------------ */

  const loadAdminStatus = useCallback(async () => {
    setStatusLoading(true);
    setStatusError('');
    try {
      const response = await authedFetch('/api/admin/status');
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not read integration status.');
      }
      setAdminStatus(data as AdminStatus);
    } catch (err) {
      setStatusError(
        err instanceof Error
          ? err.message
          : 'Could not read integration status. Check the server configuration.'
      );
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab !== 'settings') return;
    void loadAdminStatus();
  }, [activeTab, loadAdminStatus]);

  useEffect(() => {
    if (editingCookbook) {
      setCookbookPdfUrl(editingCookbook.pdfUrl || '');
      setCookbookImageUrl(editingCookbook.image || '');
      return;
    }
    if (isAddingCookbook) {
      setCookbookPdfUrl('');
      setCookbookPdfUploadProgress(0);
      setCookbookImageUrl('');
      setCookbookImageUploadProgress(0);
    }
  }, [editingCookbook, isAddingCookbook]);

  /* ------------------------------------------------------------------ */
  /* Analytics                                                          */
  /* ------------------------------------------------------------------ */

  const analytics = useMemo(() => {
    const paid = purchases.filter((purchase) => (purchase.status ?? 'paid') === 'paid');
    const totalRevenue = paid.reduce((sum, purchase) => sum + Number(purchase.amount_paid ?? 0), 0);
    const orderCount = paid.length;
    const unitsSold = paid.reduce((sum, purchase) => sum + Number(purchase.quantity ?? 1), 0);
    const avgOrderValue = orderCount > 0 ? totalRevenue / orderCount : 0;

    const buildSeries = (count: number) => {
      const days: { name: string; revenue: number; sales: number }[] = [];
      for (let i = count - 1; i >= 0; i -= 1) {
        const day = new Date();
        day.setHours(12, 0, 0, 0);
        day.setDate(day.getDate() - i);
        const key = toLocalDateString(day);
        const rows = paid.filter((purchase) => (purchase.purchased_at ?? '').slice(0, 10) === key);
        days.push({
          name:
            count <= 7
              ? day.toLocaleDateString('en-US', { weekday: 'short' })
              : day.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          revenue: Math.round(rows.reduce((sum, purchase) => sum + Number(purchase.amount_paid ?? 0), 0)),
          sales: rows.reduce((sum, purchase) => sum + Number(purchase.quantity ?? 1), 0),
        });
      }
      return days;
    };

    const productMap = new Map<string, { title: string; units: number; revenue: number }>();
    const cookbookSales = new Map<string, { units: number; revenue: number }>();

    for (const purchase of paid) {
      const key = purchase.product_id || purchase.cookbook_id || purchase.title || 'untitled';
      const existing = productMap.get(key) ?? {
        title: purchase.title || 'Untitled product',
        units: 0,
        revenue: 0,
      };
      existing.units += Number(purchase.quantity ?? 1);
      existing.revenue += Number(purchase.amount_paid ?? 0);
      productMap.set(key, existing);

      const keys = new Set(
        [purchase.cookbook_id, purchase.product_id].filter(Boolean) as string[]
      );
      for (const salesKey of keys) {
        const sales = cookbookSales.get(salesKey) ?? { units: 0, revenue: 0 };
        sales.units += Number(purchase.quantity ?? 1);
        sales.revenue += Number(purchase.amount_paid ?? 0);
        cookbookSales.set(salesKey, sales);
      }
    }

    const recentOrders = [...paid]
      .sort((a, b) => (b.purchased_at ?? '').localeCompare(a.purchased_at ?? ''))
      .slice(0, 8);

    const topProducts = [...productMap.values()]
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    return {
      totalRevenue,
      orderCount,
      unitsSold,
      avgOrderValue,
      series7: buildSeries(7),
      series30: buildSeries(30),
      recentOrders,
      topProducts,
      cookbookSales,
    };
  }, [purchases]);

  const chartSeries = chartRange === 7 ? analytics.series7 : analytics.series30;
  const chartTotal = chartSeries.reduce(
    (sum, point) => sum + (activeMetric === 'revenue' ? point.revenue : point.sales),
    0
  );

  const activeSubscribers = subscribers.filter((subscriber) => subscriber.status === 'Active').length;

  const trainingSummary = useMemo(() => {
    const today = toLocalDateString(new Date());
    const confirmed = trainingBookings.filter((booking) => booking.status === 'confirmed');
    const upcoming = confirmed
      .filter((booking) => booking.date >= today)
      .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
    return {
      confirmed: confirmed.length,
      pending: trainingBookings.filter((booking) => booking.status === 'pending_payment').length,
      attended: trainingBookings.filter((booking) => booking.status === 'attended').length,
      noShow: trainingBookings.filter((booking) => booking.status === 'no_show').length,
      depositsHeld: confirmed.reduce((sum, booking) => sum + booking.depositAmount, 0),
      upcoming,
    };
  }, [trainingBookings]);

  const filteredCookbooks = useMemo(() => {
    const query = cookbookSearch.trim().toLowerCase();
    return cookbooks.filter((book) => {
      if (cookbookCategory !== 'all' && book.category !== cookbookCategory) return false;
      if (!query) return true;
      return [book.title, book.description, book.category, book.tag]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));
    });
  }, [cookbooks, cookbookCategory, cookbookSearch]);

  const filteredSubscribers = useMemo(() => {
    const query = subscriberSearch.trim().toLowerCase();
    return subscribers.filter((subscriber) => {
      if (subscriberFilter !== 'all' && subscriber.status !== subscriberFilter) return false;
      if (!query) return true;
      return subscriber.email.toLowerCase().includes(query);
    });
  }, [subscribers, subscriberFilter, subscriberSearch]);

  /* ------------------------------------------------------------------ */
  /* Exports                                                            */
  /* ------------------------------------------------------------------ */

  const handleExportRevenue = () => {
    const header =
      'Order ID,Payment ID,Product,Kind,Qty,Amount,Currency,Purchased At,Status';
    const rows = purchases.map((purchase) =>
      [
        purchase.razorpay_order_id ?? '',
        purchase.razorpay_payment_id ?? '',
        `"${(purchase.title ?? '').replace(/"/g, '""')}"`,
        purchase.product_kind ?? 'cookbook',
        purchase.quantity ?? 1,
        Number(purchase.amount_paid ?? 0).toFixed(2),
        purchase.currency ?? 'INR',
        purchase.purchased_at,
        purchase.status ?? 'paid',
      ].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `saketh-revenue-${toLocalDateString(new Date())}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast(`${purchases.length} order rows exported.`, 'success');
  };

  const exportSubscribers = () => {
    const cell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const header = 'Email,Joined,Status';
    const rows = filteredSubscribers.map((subscriber) =>
      [subscriber.email, subscriber.date, subscriber.status].map(cell).join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `saketh-subscribers-${toLocalDateString(new Date())}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast(`${filteredSubscribers.length} subscribers exported.`, 'success');
  };

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast(`${label} copied.`, 'success');
    } catch {
      toast('Clipboard is unavailable in this browser.', 'error');
    }
  };

  /* ------------------------------------------------------------------ */
  /* Mutations                                                          */
  /* ------------------------------------------------------------------ */

  const guardDemo = (): boolean => {
    if (!isDemo) return false;
    toast('Demo mode: connect Supabase to save changes.', 'warning');
    return true;
  };

  const handleSaveDietPlan = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (guardDemo()) return;
    const formData = new FormData(event.currentTarget);
    const id = editingDietPlan?.id || `plan-${Date.now()}`;
    const newPlan: DietPlan = {
      id,
      title: formData.get('title') as string,
      description: formData.get('description') as string,
      price: parseFloat(formData.get('price') as string),
      period: (formData.get('period') as string) || 'quarter',
      image:
        (formData.get('image') as string) ||
        'https://images.unsplash.com/photo-1490645935967-10de6ba17061',
      badge: formData.get('badge') as string,
      popular: formData.get('popular') === 'on',
    };

    if (Number.isNaN(newPlan.price) || newPlan.price < 0) {
      toast('Please enter a valid numeric price.', 'error');
      return;
    }

    setIsSavingDietPlan(true);
    try {
      const normalizedPlan = Object.fromEntries(
        Object.entries(newPlan).map(([key, value]) => [key.toLowerCase(), value])
      );
      const { error } = await supabase.from('dietplans').upsert(normalizedPlan, { onConflict: 'id' });
      if (error) throw error;
      setEditingDietPlan(null);
      setIsAddingDietPlan(false);
      toast('Diet plan saved.', 'success');
      onCatalogChanged?.();
    } catch (err) {
      console.error('Diet plan save failed:', err);
      toast(err instanceof Error ? err.message : 'Failed to save diet plan.', 'error');
    } finally {
      setIsSavingDietPlan(false);
    }
  };

  const handleDeleteDietPlan = async (id: string) => {
    const ok = await confirm('Delete this diet plan?');
    if (!ok || guardDemo()) return;
    try {
      const { error } = await supabase.from('dietplans').delete().eq('id', id);
      if (error) throw error;
      toast('Diet plan deleted.', 'success');
      onCatalogChanged?.();
    } catch (err) {
      console.error('Diet plan delete failed:', err);
      toast(err instanceof Error ? err.message : 'Failed to delete diet plan.', 'error');
    }
  };

  const handleSaveCookbook = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (guardDemo()) return;
    const formData = new FormData(event.currentTarget);
    const id = editingCookbook?.id || `book-${Date.now()}`;
    const rawFeatures = (formData.get('features') as string) || '';
    const pdfUrl = cookbookPdfUrl.trim();
    const oldPrice = formData.get('oldPrice')
      ? parseFloat(formData.get('oldPrice') as string)
      : undefined;
    const tag = (formData.get('tag') as string)?.trim();

    const newBook: Cookbook = {
      id,
      title: formData.get('title') as string,
      description: formData.get('description') as string,
      price: parseFloat(formData.get('price') as string),
      image:
        cookbookImageUrl.trim() ||
        (formData.get('image') as string) ||
        'https://images.unsplash.com/photo-1546069901-ba9599a7e63c',
      category: formData.get('category') as Cookbook['category'],
      features: rawFeatures
        .split(',')
        .map((feature) => feature.trim())
        .filter(Boolean),
      ...(pdfUrl ? { pdfUrl } : {}),
      ...(tag ? { tag } : {}),
      ...(oldPrice ? { oldPrice } : {}),
    };

    if (Number.isNaN(newBook.price) || newBook.price < 0) {
      toast('Please enter a valid numeric price.', 'error');
      return;
    }
    if (!newBook.title.trim()) {
      toast('A cookbook title is required.', 'error');
      return;
    }

    setIsSavingCookbook(true);
    try {
      const normalizedBook = Object.fromEntries(
        Object.entries(newBook).map(([key, value]) => [key.toLowerCase(), value])
      );
      const { error } = await supabase.from('cookbooks').upsert(normalizedBook, { onConflict: 'id' });
      if (error) throw error;
      setEditingCookbook(null);
      setIsAddingCookbook(false);
      toast('Cookbook saved.', 'success');
      onCatalogChanged?.();
    } catch (err) {
      console.error('Cookbook save failed:', err);
      toast(err instanceof Error ? err.message : 'Failed to save cookbook.', 'error');
    } finally {
      setIsSavingCookbook(false);
    }
  };

  const handleCookbookPdfUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf') {
      toast('Please upload a PDF file.', 'error');
      event.target.value = '';
      return;
    }

    setCookbookPdfUploadProgress(0);
    setIsUploadingCookbookPdf(true);
    try {
      const folderId = editingCookbook?.id || `draft-${Date.now()}`;
      const uploadForm = new FormData();
      uploadForm.append('file', file);
      uploadForm.append('cookbookId', folderId);
      const authToken = await getAuthToken();

      const response = await new Promise<{ pdfUrl: string }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.upload.onprogress = (progressEvent) => {
          if (!progressEvent.lengthComputable) return;
          setCookbookPdfUploadProgress(
            Math.min(95, Math.round((progressEvent.loaded / progressEvent.total) * 95))
          );
        };
        xhr.onload = () => {
          try {
            const data = JSON.parse(xhr.responseText || '{}');
            if (xhr.status >= 200 && xhr.status < 300 && data.pdfUrl) {
              resolve(data);
              return;
            }
            reject(new Error(data.error || `Drive upload failed with status ${xhr.status}.`));
          } catch (parseError) {
            reject(parseError);
          }
        };
        xhr.onerror = () => reject(new Error('Drive upload request failed.'));
        xhr.open('POST', '/api/drive-upload');
        if (authToken) xhr.setRequestHeader('Authorization', `Bearer ${authToken}`);
        xhr.send(uploadForm);
      });

      setCookbookPdfUrl(response.pdfUrl);
      setCookbookPdfUploadProgress(100);
      toast('PDF uploaded to Google Drive.', 'success');
    } catch (err) {
      console.error('Cookbook PDF upload failed:', err);
      toast(err instanceof Error ? err.message : 'Google Drive PDF upload failed.', 'error');
    } finally {
      setIsUploadingCookbookPdf(false);
      event.target.value = '';
    }
  };

  const handleCookbookImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast('Please select an image file (JPG, PNG, WebP or GIF).', 'error');
      event.target.value = '';
      return;
    }

    setCookbookImageUploadProgress(0);
    setIsUploadingCookbookImage(true);
    try {
      const folderId = editingCookbook?.id || `draft-${Date.now()}`;
      const uploadForm = new FormData();
      uploadForm.append('file', file);
      uploadForm.append('cookbookId', folderId);
      const authToken = await getAuthToken();

      const response = await new Promise<{ imageUrl: string }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.upload.onprogress = (progressEvent) => {
          if (!progressEvent.lengthComputable) return;
          setCookbookImageUploadProgress(
            Math.min(95, Math.round((progressEvent.loaded / progressEvent.total) * 95))
          );
        };
        xhr.onload = () => {
          try {
            const data = JSON.parse(xhr.responseText || '{}');
            if (xhr.status >= 200 && xhr.status < 300 && data.imageUrl) {
              resolve(data);
              return;
            }
            reject(new Error(data.error || `Image upload failed with status ${xhr.status}.`));
          } catch (parseError) {
            reject(parseError);
          }
        };
        xhr.onerror = () => reject(new Error('Image upload request failed.'));
        xhr.open('POST', '/api/image-upload');
        if (authToken) xhr.setRequestHeader('Authorization', `Bearer ${authToken}`);
        xhr.send(uploadForm);
      });

      setCookbookImageUrl(response.imageUrl);
      setCookbookImageUploadProgress(100);
      toast('Cover image uploaded.', 'success');
    } catch (err) {
      console.error('Cookbook image upload failed:', err);
      toast(err instanceof Error ? err.message : 'Cover image upload failed.', 'error');
    } finally {
      setIsUploadingCookbookImage(false);
      event.target.value = '';
    }
  };

  const handleDeleteCookbook = async (id: string) => {
    const ok = await confirm('Delete this cookbook? This cannot be undone.');
    if (!ok || guardDemo()) return;
    try {
      const { error } = await supabase.from('cookbooks').delete().eq('id', id);
      if (error) throw error;
      toast('Cookbook deleted.', 'success');
      onCatalogChanged?.();
    } catch (err) {
      console.error('Cookbook delete failed:', err);
      toast(err instanceof Error ? err.message : 'Failed to delete cookbook.', 'error');
    }
  };

  const handleSaveEvent = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (guardDemo()) return;
    const formData = new FormData(event.currentTarget);
    const id = editingEvent?.id || `event-${Date.now()}`;
    const newEvent: EventSession = {
      id,
      title: formData.get('title') as string,
      description: formData.get('description') as string,
      date: formData.get('date') as string,
      month: formData.get('month') as string,
      time: formData.get('time') as string,
      tag: formData.get('tag') as string,
      image:
        (formData.get('image') as string) ||
        'https://images.unsplash.com/photo-1556910103-1c02745aae4d',
      joined: editingEvent?.joined || 0,
      tagColor: editingEvent?.tagColor || 'bg-brand-beige text-black',
    };

    setIsSavingEvent(true);
    try {
      const normalizedEvent = Object.fromEntries(
        Object.entries(newEvent).map(([key, value]) => [key.toLowerCase(), value])
      );
      const { error } = await supabase.from('events').upsert(normalizedEvent, { onConflict: 'id' });
      if (error) throw error;
      setEditingEvent(null);
      setIsAddingEvent(false);
      toast('Schedule published.', 'success');
      onCatalogChanged?.();
    } catch (err) {
      console.error('Event save failed:', err);
      toast(err instanceof Error ? err.message : 'Failed to save event.', 'error');
    } finally {
      setIsSavingEvent(false);
    }
  };

  const handleDeleteEvent = async (id: string) => {
    const ok = await confirm('Delete this schedule?');
    if (!ok || guardDemo()) return;
    try {
      const { error } = await supabase.from('events').delete().eq('id', id);
      if (error) throw error;
      toast('Schedule deleted.', 'success');
      onCatalogChanged?.();
    } catch (err) {
      console.error('Event delete failed:', err);
      toast(err instanceof Error ? err.message : 'Failed to delete event.', 'error');
    }
  };

  const handleDeleteSubscriber = async (id: string) => {
    const ok = await confirm('Remove this subscriber?');
    if (!ok || guardDemo()) return;
    try {
      const { error } = await supabase.from('subscribers').delete().eq('id', id);
      if (error) throw error;
      toast('Subscriber removed.', 'success');
      onCatalogChanged?.();
    } catch (err) {
      console.error('Subscriber delete failed:', err);
      toast(err instanceof Error ? err.message : 'Failed to delete subscriber.', 'error');
    }
  };

  const handleToggleSubscriberStatus = async (subscriber: Subscriber) => {
    if (guardDemo()) return;
    const newStatus = subscriber.status === 'Active' ? 'Unsubscribed' : 'Active';
    try {
      const { error } = await supabase
        .from('subscribers')
        .update({ status: newStatus })
        .eq('id', subscriber.id);
      if (error) throw error;
      toast(`Subscriber marked ${newStatus}.`, 'success');
      onCatalogChanged?.();
    } catch (err) {
      console.error('Subscriber status toggle failed:', err);
      toast(err instanceof Error ? err.message : 'Failed to update subscriber status.', 'error');
    }
  };

  /* ------------------------------------------------------------------ */
  /* Derived presentation                                               */
  /* ------------------------------------------------------------------ */

  const meta = SECTION_META[activeTab];
  const sectionIndex = ADMIN_NAV_ITEMS.findIndex((item) => item.id === activeTab) + 1;
  const catalogCounts: Partial<Record<AdminSection, number>> = {
    cookbooks: cookbooks.length,
    dietPlans: dietPlans.length,
    schedules: events.length,
    subscribers: activeSubscribers,
  };

  return (
    <div className="relative min-h-screen bg-[#080808] pb-24 pt-20 safe-bottom md:pt-28">
      <div className="mx-auto max-w-[1600px] px-4 md:px-8">
        <div className="grid gap-8 lg:grid-cols-[248px_minmax(0,1fr)]">
          {/* Desktop rail */}
          <aside className="hidden lg:block">
            <div className="sticky top-28 max-h-[calc(100dvh-8rem)] overflow-y-auto border border-white/10 bg-[#0b0b0b]">
              <div className="border-b border-white/10 p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <BrandMark size={30} />
                    <p className="truncate text-[9px] font-semibold uppercase tracking-[0.24em] text-white/40">
                      Admin console
                    </p>
                  </div>
                  {isDemo ? (
                    <WifiOff className="h-3.5 w-3.5 flex-none text-white/30" />
                  ) : (
                    <Wifi className="h-3.5 w-3.5 flex-none text-white/60" />
                  )}
                </div>
                <p className="mt-2 font-serif text-2xl">{isDemo ? 'Sample' : 'Live'}</p>
                <p className="mt-1 text-[9px] uppercase tracking-[0.14em] text-white/30">
                  {isDemo ? 'Demo data · no writes' : 'Supabase connected'}
                </p>
              </div>

              <nav className="p-2">
                {ADMIN_NAV_ITEMS.map((item, index) => {
                  const active = activeTab === item.id;
                  const count = catalogCounts[item.id];
                  const badge = item.id === 'training' ? trainingUnseen : count;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileSection(item.id);
                      }}
                      className={`group flex w-full items-center gap-3 border-l-2 px-3 py-3 text-left transition-colors ${
                        active
                          ? 'border-white bg-white text-[#080808]'
                          : 'border-transparent text-white/75 hover:border-white/30 hover:bg-white/[0.03] hover:text-white'
                      }`}
                    >
                      <span className={`font-mono text-[8px] ${active ? 'text-[#080808]/45' : 'text-white/25'}`}>
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <item.icon className="h-4 w-4 flex-none" />
                      <span className="flex-1 text-xs font-semibold tracking-wide">
                        {item.label}
                      </span>
                      {badge !== undefined && badge > 0 && (
                        <span
                          className={`inline-flex h-4 min-w-4 items-center justify-center px-1 text-[8px] font-bold ${
                            active ? 'bg-[#080808] text-white' : 'bg-white text-[#080808]'
                          }`}
                        >
                          {badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              <div className="border-t border-white/10 p-4">
                <p className="truncate text-[10px] text-white/45">{user?.email ?? 'Signed-in admin'}</p>
                <div className="mt-3 flex flex-col gap-2">
                  <button
                    onClick={() => onNavigate?.('home')}
                    className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.14em] text-white/40 transition-colors hover:text-white"
                  >
                    <Home className="h-3.5 w-3.5" /> View site
                  </button>
                  {onLogout && (
                    <button
                      onClick={onLogout}
                      className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.14em] text-white/40 transition-colors hover:text-white"
                    >
                      <LogOut className="h-3.5 w-3.5" /> Sign out
                    </button>
                  )}
                </div>
              </div>
            </div>
          </aside>

          <main className="min-w-0">
            {/* Mobile section picker */}
            {!mobileSection && (
              <div className="lg:hidden">
                <div className="mb-8">
                  <div className="flex items-center gap-3">
                    <BrandMark size={44} priority />
                    <p className="text-[9px] font-semibold uppercase tracking-[0.26em] text-white/40">
                      Admin console
                    </p>
                  </div>
                  <h1 className="mt-3 font-serif text-4xl leading-none">Management</h1>
                  <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/45">
                    Choose a section. The rail returns whenever you need to switch.
                  </p>
                  {isDemo && (
                    <p className="mt-4 border border-dashed border-white/20 px-4 py-3 text-[10px] leading-relaxed text-white/40">
                      Sample mode: connect Supabase to edit catalogs and receive live bookings.
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  {ADMIN_NAV_ITEMS.map((item, index) => {
                    const count = catalogCounts[item.id];
                    const badge = item.id === 'training' ? trainingUnseen : count;
                    return (
                      <button
                        key={item.id}
                        onClick={() => openSection(item.id)}
                        className="group flex w-full items-start gap-4 border border-white/10 bg-[#0b0b0b] p-4 text-left transition-colors hover:border-white/30"
                      >
                        <span className="font-mono text-[9px] text-white/25">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <item.icon className="h-4 w-4 text-white/60" />
                            <span className="font-serif text-xl">{item.label}</span>
                            {badge !== undefined && badge > 0 && (
                              <span className="inline-flex h-4 min-w-4 items-center justify-center bg-white px-1 text-[8px] font-bold text-[#080808]">
                                {badge}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-[9px] uppercase tracking-[0.12em] text-white/30">
                            {item.description}
                          </p>
                        </div>
                        <ChevronRight className="mt-1 h-4 w-4 flex-none text-white/25 transition-colors group-hover:text-white" />
                      </button>
                    );
                  })}
                </div>
                <button
                  onClick={() => onNavigate?.('home')}
                  className="mt-5 flex w-full items-center justify-center gap-2 border border-white/15 py-3.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white/45 transition-colors hover:border-white hover:text-white"
                >
                  <Home className="h-3.5 w-3.5" /> Back to site
                </button>
                {onLogout && (
                  <button
                    onClick={onLogout}
                    className="mt-2 flex w-full items-center justify-center gap-2 border border-white/10 py-3.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white/35 transition-colors hover:border-white/40 hover:text-white"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign out
                  </button>
                )}
              </div>
            )}

            <div className={mobileSection ? 'block' : 'hidden lg:block'}>
              {mobileSection && (
                <button
                  onClick={() => setMobileSection(null)}
                  className="mb-5 flex min-h-[44px] items-center gap-1.5 text-white/45 transition-colors hover:text-white lg:hidden"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span className="text-[10px] font-bold uppercase tracking-[0.16em]">
                    All sections
                  </span>
                </button>
              )}

              {/* Section header */}
              <header className="mb-8 flex flex-col gap-5 border-b border-white/10 pb-6 md:flex-row md:items-end md:justify-between">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/40">
                      Admin / {String(sectionIndex).padStart(2, '0')}
                    </span>
                    <span className="h-1 w-1 rounded-full bg-white/50" />
                    <span className="text-[9px] uppercase tracking-[0.16em] text-white/30">
                      {isDemo ? 'Sample data' : 'Live data'}
                    </span>
                  </div>
                  <h1 className="mt-3 font-serif text-4xl leading-none md:text-5xl">{meta.title}</h1>
                  <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/45">
                    {meta.description}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {activeTab === 'overview' && (
                    <>
                      <button onClick={handleExportRevenue} className={ghostButton}>
                        <Download className="h-3.5 w-3.5" /> Export revenue
                      </button>
                      <button onClick={() => openSection('training')} className={primaryButton}>
                        <CalendarDays className="h-3.5 w-3.5" /> Training desk
                      </button>
                    </>
                  )}
                  {activeTab === 'cookbooks' && !isAddingCookbook && !editingCookbook && (
                    <button onClick={() => setIsAddingCookbook(true)} className={primaryButton} id="add-cookbook-btn">
                      <Plus className="h-3.5 w-3.5" /> Add cookbook
                    </button>
                  )}
                  {activeTab === 'dietPlans' && !isAddingDietPlan && !editingDietPlan && (
                    <button onClick={() => setIsAddingDietPlan(true)} className={primaryButton} id="add-dietplan-btn">
                      <Plus className="h-3.5 w-3.5" /> New plan
                    </button>
                  )}
                  {activeTab === 'schedules' && !isAddingEvent && !editingEvent && (
                    <button onClick={() => setIsAddingEvent(true)} className={primaryButton} id="add-schedule-btn">
                      <Plus className="h-3.5 w-3.5" /> New schedule
                    </button>
                  )}
                  {activeTab === 'subscribers' && (
                    <button onClick={exportSubscribers} className={ghostButton}>
                      <Download className="h-3.5 w-3.5" /> Export CSV
                    </button>
                  )}
                  {activeTab === 'settings' && (
                    <button onClick={() => void loadAdminStatus()} className={ghostButton}>
                      <RefreshCw className={`h-3.5 w-3.5 ${statusLoading ? 'animate-spin' : ''}`} />
                      Refresh status
                    </button>
                  )}
                </div>
              </header>

              {isDemo && activeTab !== 'training' && (
                <div className="mb-8 flex items-start gap-3 border border-dashed border-white/20 px-4 py-3 text-[10px] leading-relaxed text-white/40">
                  <WifiOff className="mt-0.5 h-3.5 w-3.5 flex-none" />
                  <span>
                    Sample mode is active. Public pages show bundled content and this console is
                    read-only. Connect Supabase in Vercel to edit catalogs and receive bookings.
                  </span>
                </div>
              )}

              {/* ---------------------------------------------------- Overview */}
              {activeTab === 'overview' && (
                <div className="space-y-8">
                  <div className="grid gap-px overflow-hidden border border-white/10 bg-white/10 sm:grid-cols-2 xl:grid-cols-4">
                    <MetricCard
                      label="Gross revenue"
                      value={money(analytics.totalRevenue)}
                      hint="Lifetime verified, paid orders"
                      icon={DollarSign}
                    />
                    <MetricCard
                      label="Paid orders"
                      value={analytics.orderCount.toLocaleString('en-IN')}
                      hint={`${activeSubscribers} active subscribers on file`}
                      icon={ShoppingBag}
                    />
                    <MetricCard
                      label="Units sold"
                      value={analytics.unitsSold.toLocaleString('en-IN')}
                      hint="Cookbooks, plans, courses & services"
                      icon={Package}
                    />
                    <MetricCard
                      label="Average order"
                      value={money(analytics.avgOrderValue)}
                      hint="Revenue divided by paid orders"
                      icon={TrendingUp}
                    />
                  </div>

                  <div className="grid gap-px overflow-hidden border border-white/10 bg-white/10 sm:grid-cols-2 xl:grid-cols-4">
                    <MetricCard
                      label="Upcoming consultations"
                      value={trainingSummary.upcoming.length.toLocaleString('en-IN')}
                      hint="Confirmed sessions inside the next two weeks"
                      icon={CalendarDays}
                    />
                    <MetricCard
                      label="Deposits held"
                      value={money(trainingSummary.depositsHeld)}
                      hint="Consultation credits awaiting attendance"
                      icon={ShieldCheck}
                    />
                    <MetricCard
                      label="Attended"
                      value={trainingSummary.attended.toLocaleString('en-IN')}
                      hint={`${trainingSummary.noShow} no-shows recorded`}
                      icon={CheckCircle2}
                    />
                    <MetricCard
                      label="Awaiting payment"
                      value={trainingSummary.pending.toLocaleString('en-IN')}
                      hint="Held slots that have not completed checkout"
                      icon={Clock3}
                    />
                  </div>

                  <div className="grid gap-8 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
                    <section className="border border-white/10 bg-[#0b0b0b]">
                      <div className="flex flex-col gap-4 border-b border-white/10 p-5 md:flex-row md:items-end md:justify-between md:p-7">
                        <div>
                          <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/40">
                            Growth performance
                          </p>
                          <h2 className="mt-2 font-serif text-2xl">
                            {activeMetric === 'revenue' ? 'Revenue' : 'Orders'} · last {chartRange} days
                          </h2>
                          <p className="mt-1 font-mono text-[11px] text-white/40">
                            {activeMetric === 'revenue'
                              ? `${money(chartTotal)} across ${chartSeries.reduce((sum, point) => sum + point.sales, 0)} units`
                              : `${chartTotal} units across ${chartRange} days`}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <div className="flex border border-white/15">
                            {([7, 30] as const).map((range) => (
                              <button
                                key={range}
                                onClick={() => setChartRange(range)}
                                className={`px-3 py-2 text-[9px] font-bold uppercase tracking-[0.12em] transition-colors ${
                                  chartRange === range
                                    ? 'bg-white text-[#080808]'
                                    : 'text-white/45 hover:text-white'
                                }`}
                              >
                                {range}d
                              </button>
                            ))}
                          </div>
                          <div className="flex border border-white/15">
                            {(
                              [
                                ['revenue', 'Revenue'],
                                ['sales', 'Orders'],
                              ] as Array<['revenue' | 'sales', string]>
                            ).map(([metric, label]) => (
                              <button
                                key={metric}
                                onClick={() => setActiveMetric(metric)}
                                className={`px-3 py-2 text-[9px] font-bold uppercase tracking-[0.12em] transition-colors ${
                                  activeMetric === metric
                                    ? 'bg-white text-[#080808]'
                                    : 'text-white/45 hover:text-white'
                                }`}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="w-full min-w-0 p-4 md:p-6">
                        <TrendChart data={chartSeries} metric={activeMetric} />
                      </div>
                    </section>

                    <section className="border border-white/10 bg-[#0b0b0b]">
                      <div className="flex items-end justify-between gap-3 border-b border-white/10 p-5">
                        <div>
                          <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/40">
                            Ranked by revenue
                          </p>
                          <h2 className="mt-2 font-serif text-2xl">Top products</h2>
                        </div>
                        <button
                          onClick={() => openSection('cookbooks')}
                          className="text-[9px] font-bold uppercase tracking-[0.14em] text-white/35 transition-colors hover:text-white"
                        >
                          Catalog
                        </button>
                      </div>
                      {analytics.topProducts.length === 0 ? (
                        <div className="px-5 py-14 text-center">
                          <ShoppingBag className="mx-auto h-6 w-6 text-white/20" />
                          <p className="mt-3 font-serif text-lg text-white/50">No paid sales yet.</p>
                          <p className="mt-1 text-[10px] text-white/30">
                            Verified orders will rank here automatically.
                          </p>
                        </div>
                      ) : (
                        <div className="divide-y divide-white/10">
                          {analytics.topProducts.map((product, index) => (
                            <div key={`${product.title}-${index}`} className="flex items-start gap-3 p-4">
                              <span className="mt-1 font-mono text-[9px] text-white/25">
                                {String(index + 1).padStart(2, '0')}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm text-white">{product.title}</p>
                                <p className="mt-0.5 text-[9px] uppercase tracking-[0.12em] text-white/30">
                                  {product.units} unit{product.units === 1 ? '' : 's'}
                                </p>
                              </div>
                              <span className="font-mono text-xs text-white/60">
                                {money(product.revenue)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  </div>

                  <div className="grid gap-8 xl:grid-cols-2">
                    <section className="border border-white/10 bg-[#0b0b0b]">
                      <div className="flex items-end justify-between gap-3 border-b border-white/10 p-5">
                        <div>
                          <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/40">
                            Ledger
                          </p>
                          <h2 className="mt-2 font-serif text-2xl">Recent orders</h2>
                        </div>
                        <button
                          onClick={handleExportRevenue}
                          className="text-[9px] font-bold uppercase tracking-[0.14em] text-white/35 transition-colors hover:text-white"
                        >
                          Export
                        </button>
                      </div>
                      {analytics.recentOrders.length === 0 ? (
                        <div className="px-5 py-14 text-center">
                          <FileText className="mx-auto h-6 w-6 text-white/20" />
                          <p className="mt-3 font-serif text-lg text-white/50">No orders recorded.</p>
                        </div>
                      ) : (
                        <div className="divide-y divide-white/10">
                          {analytics.recentOrders.map((order) => (
                            <div key={order.id} className="flex items-center gap-3 p-4">
                              <div className="flex h-9 w-9 flex-none items-center justify-center border border-white/10">
                                <Package className="h-4 w-4 text-white/35" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm text-white">{order.title}</p>
                                <p className="mt-0.5 text-[9px] uppercase tracking-[0.12em] text-white/30">
                                  {formatOrderDate(order.purchased_at)} · {order.product_kind ?? 'cookbook'}
                                </p>
                              </div>
                              <div className="text-right">
                                <p className="font-mono text-xs text-white">
                                  {money(Number(order.amount_paid ?? 0))}
                                </p>
                                <span
                                  className={`mt-1 inline-flex border px-1.5 py-0.5 text-[7px] font-bold uppercase tracking-[0.12em] ${purchaseStatusClasses(
                                    order.status ?? 'paid'
                                  )}`}
                                >
                                  {order.status ?? 'paid'}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>

                    <section className="border border-white/10 bg-[#0b0b0b]">
                      <div className="flex items-end justify-between gap-3 border-b border-white/10 p-5">
                        <div>
                          <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/40">
                            Training desk
                          </p>
                          <h2 className="mt-2 font-serif text-2xl">Upcoming consultations</h2>
                        </div>
                        <button
                          onClick={() => openSection('training')}
                          className="text-[9px] font-bold uppercase tracking-[0.14em] text-white/35 transition-colors hover:text-white"
                        >
                          Open
                        </button>
                      </div>
                      {trainingLoading ? (
                        <div className="p-4" aria-busy="true">
                          <LoadingLabel label="Loading upcoming consultations" />
                          <SkeletonRows rows={4} rowClassName="h-16" />
                        </div>
                      ) : trainingSummary.upcoming.length === 0 ? (
                        <div className="px-5 py-14 text-center">
                          <CalendarDays className="mx-auto h-6 w-6 text-white/20" />
                          <p className="mt-3 font-serif text-lg text-white/50">
                            No confirmed consultations.
                          </p>
                          <p className="mt-1 text-[10px] text-white/30">
                            Publish availability, then paid bookings appear here.
                          </p>
                        </div>
                      ) : (
                        <div className="divide-y divide-white/10">
                          {trainingSummary.upcoming.slice(0, 5).map((booking) => {
                            const [year, month, day] = booking.date.split('-').map(Number);
                            const parsed = new Date(year, month - 1, day);
                            return (
                              <div key={booking.id} className="flex items-start gap-3 p-4">
                                <div className="flex w-11 flex-none flex-col items-center border border-white/15 py-1.5">
                                  <span className="font-serif text-lg leading-none">
                                    {parsed.getDate()}
                                  </span>
                                  <span className="mt-1 text-[7px] uppercase tracking-[0.1em] text-white/40">
                                    {parsed.toLocaleDateString('en-US', { month: 'short' })}
                                  </span>
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate font-serif text-lg">{booking.clientName}</p>
                                  <p className="mt-0.5 text-[10px] text-white/40">
                                    {booking.packageTitle} · {formatTrainingTime(booking.time)}
                                  </p>
                                  <a
                                    href={`tel:${booking.phone}`}
                                    className="mt-1 inline-flex items-center gap-1.5 text-[10px] text-white/50 hover:text-white"
                                  >
                                    <Phone className="h-3 w-3" /> {booking.phone}
                                  </a>
                                </div>
                                <span className="font-mono text-[10px] text-white/45">
                                  ₹{booking.depositAmount}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  </div>

                  <div className="grid gap-px overflow-hidden border border-white/10 bg-white/10 sm:grid-cols-2 xl:grid-cols-4">
                    {[
                      {
                        label: 'Add a cookbook',
                        hint: 'Title, cover, price and PDF',
                        icon: BookOpen,
                        onClick: () => openSection('cookbooks'),
                      },
                      {
                        label: 'Publish slots',
                        hint: 'Open the next two weeks',
                        icon: CalendarDays,
                        onClick: () => openSection('training'),
                      },
                      {
                        label: 'Review inquiries',
                        hint: 'Service work & custom briefs',
                        icon: Briefcase,
                        onClick: () => openSection('services'),
                      },
                      {
                        label: 'Export subscribers',
                        hint: 'Download the mailing list',
                        icon: Download,
                        onClick: () => openSection('subscribers'),
                      },
                    ].map((action) => (
                      <button
                        key={action.label}
                        onClick={action.onClick}
                        className="group flex items-start gap-3 bg-[#080808] p-5 text-left transition-colors hover:bg-white/[0.04]"
                      >
                        <action.icon className="mt-0.5 h-4 w-4 flex-none text-white/35 transition-colors group-hover:text-white" />
                        <span>
                          <span className="block text-xs font-semibold tracking-wide text-white/70">
                            {action.label}
                          </span>
                          <span className="mt-1 block text-[9px] text-white/30">{action.hint}</span>
                        </span>
                        <ArrowUpRight className="ml-auto h-3.5 w-3.5 flex-none text-white/20 transition-colors group-hover:text-white" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* --------------------------------------------------- Cookbooks */}
              {activeTab === 'cookbooks' && (
                <div className="space-y-8">
                  {(isAddingCookbook || editingCookbook) && (
                    <section className="border border-white/15 bg-[#0b0b0b]">
                      <div className="flex items-start justify-between gap-4 border-b border-white/10 p-5 md:p-7">
                        <div>
                          <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/40">
                            {editingCookbook ? 'Edit publication' : 'New publication'}
                          </p>
                          <h2 className="mt-2 font-serif text-2xl">
                            {editingCookbook ? editingCookbook.title : 'Add a cookbook'}
                          </h2>
                        </div>
                        <button
                          onClick={() => {
                            setEditingCookbook(null);
                            setIsAddingCookbook(false);
                          }}
                          className="text-white/40 transition-colors hover:text-white"
                          aria-label="Close cookbook form"
                        >
                          <X className="h-5 w-5" />
                        </button>
                      </div>
                      <form
                        key={editingCookbook?.id ?? 'new-cookbook'}
                        onSubmit={handleSaveCookbook}
                        className="grid gap-5 p-5 md:grid-cols-2 md:p-7"
                      >
                        <div>
                          <label className={labelClass}>Cookbook title</label>
                          <input
                            name="title"
                            defaultValue={editingCookbook?.title}
                            required
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>Price (INR)</label>
                          <input
                            name="price"
                            type="number"
                            step="1"
                            min="0"
                            defaultValue={editingCookbook?.price}
                            required
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>Compare-at price (optional)</label>
                          <input
                            name="oldPrice"
                            type="number"
                            step="1"
                            min="0"
                            defaultValue={editingCookbook?.oldPrice}
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>Category</label>
                          <select
                            name="category"
                            defaultValue={editingCookbook?.category ?? 'high-protein'}
                            className={inputClass}
                          >
                            <option value="high-protein">High protein</option>
                            <option value="vegetarian">Vegetarian</option>
                            <option value="air-fryer">Air fryer</option>
                            <option value="bundle">Bundle</option>
                          </select>
                        </div>
                        <div>
                          <label className={labelClass}>Tag (optional)</label>
                          <input
                            name="tag"
                            defaultValue={editingCookbook?.tag}
                            placeholder="Bestseller"
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>Features (comma separated)</label>
                          <input
                            name="features"
                            defaultValue={editingCookbook?.features?.join(', ')}
                            required
                            className={inputClass}
                          />
                        </div>
                        <div className="md:col-span-2">
                          <label className={labelClass}>Description</label>
                          <textarea
                            name="description"
                            defaultValue={editingCookbook?.description}
                            required
                            rows={3}
                            className={`${inputClass} resize-none`}
                          />
                        </div>
                        <div className="md:col-span-2">
                          <label className={labelClass}>Cover image</label>
                          <div className="flex flex-col gap-2 md:flex-row">
                            <input
                              name="image"
                              value={cookbookImageUrl}
                              onChange={(event) => setCookbookImageUrl(event.target.value)}
                              placeholder="Upload from device or paste an image URL"
                              className={inputClass}
                            />
                            <label className="inline-flex cursor-pointer items-center justify-center gap-2 border border-white/15 px-4 py-3 text-[9px] font-bold uppercase tracking-[0.14em] text-white/55 transition-colors hover:border-white hover:text-white">
                              <Upload className="h-3.5 w-3.5" />
                              {isUploadingCookbookImage
                                ? `${cookbookImageUploadProgress}%`
                                : 'Upload'}
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/gif"
                                onChange={handleCookbookImageUpload}
                                disabled={isUploadingCookbookImage}
                                className="hidden"
                              />
                            </label>
                          </div>
                          {isUploadingCookbookImage && (
                            <div className="mt-2 h-1.5 overflow-hidden bg-white/10">
                              <div
                                className="h-full bg-white transition-all"
                                style={{ width: `${cookbookImageUploadProgress}%` }}
                              />
                            </div>
                          )}
                          {cookbookImageUrl && (
                            <div className="mt-3 flex items-center gap-3 border border-white/10 bg-[#080808] p-2.5">
                              <SmartImage src={cookbookImageUrl} alt="" className="h-14 w-20 object-cover" />
                              <a
                                href={cookbookImageUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.12em] text-white/45 hover:text-white"
                              >
                                View image <ExternalLink className="h-3 w-3" />
                              </a>
                            </div>
                          )}
                        </div>
                        <div className="md:col-span-2">
                          <label className={labelClass}>Protected PDF / Google Drive link</label>
                          <div className="flex flex-col gap-2 md:flex-row">
                            <input
                              name="pdfUrl"
                              value={cookbookPdfUrl}
                              onChange={(event) => setCookbookPdfUrl(event.target.value)}
                              placeholder="Upload to Google Drive or paste a PDF link"
                              className={inputClass}
                            />
                            <label className="inline-flex cursor-pointer items-center justify-center gap-2 border border-white/15 px-4 py-3 text-[9px] font-bold uppercase tracking-[0.14em] text-white/55 transition-colors hover:border-white hover:text-white">
                              <Upload className="h-3.5 w-3.5" />
                              {isUploadingCookbookPdf ? `${cookbookPdfUploadProgress}%` : 'Upload PDF'}
                              <input
                                type="file"
                                accept="application/pdf"
                                onChange={handleCookbookPdfUpload}
                                disabled={isUploadingCookbookPdf}
                                className="hidden"
                              />
                            </label>
                          </div>
                          {isUploadingCookbookPdf && (
                            <div className="mt-2 h-1.5 overflow-hidden bg-white/10">
                              <div
                                className="h-full bg-white transition-all"
                                style={{ width: `${cookbookPdfUploadProgress}%` }}
                              />
                            </div>
                          )}
                          {cookbookPdfUrl && (
                            <a
                              href={cookbookPdfUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-2 inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.12em] text-white/45 hover:text-white"
                            >
                              View PDF <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                        <div className="flex flex-col gap-2 pt-2 sm:flex-row md:col-span-2">
                          <button
                            type="submit"
                            disabled={isSavingCookbook || isUploadingCookbookPdf || isUploadingCookbookImage}
                            className={`${primaryButton} flex-1`}
                          >
                            {isSavingCookbook ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Save className="h-4 w-4" />
                            )}
                            {isSavingCookbook ? 'Saving…' : 'Save cookbook'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCookbook(null);
                              setIsAddingCookbook(false);
                            }}
                            className={`${ghostButton} flex-1`}
                          >
                            <X className="h-4 w-4" /> Cancel
                          </button>
                        </div>
                      </form>
                    </section>
                  )}

                  <section className="border border-white/10 bg-[#0b0b0b]">
                    <div className="flex flex-col gap-4 border-b border-white/10 p-5 md:flex-row md:items-end md:justify-between md:p-7">
                      <div>
                        <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/40">
                          Publications
                        </p>
                        <h2 className="mt-2 font-serif text-2xl">Catalog</h2>
                        <p className="mt-1 text-[11px] text-white/40">
                          {filteredCookbooks.length} of {cookbooks.length} titles
                        </p>
                      </div>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <div className="relative sm:w-56">
                          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/25" />
                          <input
                            value={cookbookSearch}
                            onChange={(event) => setCookbookSearch(event.target.value)}
                            placeholder="Search catalog"
                            className="w-full border border-white/15 bg-[#080808] py-2.5 pl-9 pr-3 text-xs text-white placeholder:text-white/25 focus:border-white focus:outline-none"
                          />
                        </div>
                        <select
                          value={cookbookCategory}
                          onChange={(event) =>
                            setCookbookCategory(event.target.value as typeof cookbookCategory)
                          }
                          className="border border-white/15 bg-[#080808] px-3 py-2.5 text-[10px] uppercase tracking-[0.12em] text-white/60 focus:border-white focus:outline-none"
                        >
                          <option value="all">All categories</option>
                          <option value="high-protein">High protein</option>
                          <option value="vegetarian">Vegetarian</option>
                          <option value="air-fryer">Air fryer</option>
                          <option value="bundle">Bundle</option>
                        </select>
                      </div>
                    </div>

                    {filteredCookbooks.length === 0 ? (
                      <div className="px-6 py-16 text-center">
                        <BookOpen className="mx-auto h-7 w-7 text-white/20" />
                        <p className="mt-4 font-serif text-xl text-white/55">
                          {cookbooks.length === 0 ? 'No cookbooks yet.' : 'No titles match this view.'}
                        </p>
                        <p className="mt-2 text-[11px] text-white/30">
                          Add a publication or clear the search filters.
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="divide-y divide-white/10 md:hidden">
                          {filteredCookbooks.map((book) => {
                            const sales = analytics.cookbookSales.get(book.id) ?? {
                              units: 0,
                              revenue: 0,
                            };
                            return (
                              <article key={book.id} className="p-4">
                                <div className="flex items-start gap-3">
                                  <SmartImage
                                    src={book.image}
                                    alt=""
                                    className="h-16 w-12 flex-none object-cover"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate font-serif text-lg">{book.title}</p>
                                    <p className="mt-1 text-[9px] uppercase tracking-[0.12em] text-white/35">
                                      {book.category}
                                      {book.tag ? ` · ${book.tag}` : ''}
                                    </p>
                                    <div className="mt-2 flex flex-wrap items-center gap-3 font-mono text-[10px] text-white/45">
                                      <span>₹{book.price.toLocaleString('en-IN')}</span>
                                      <span>{sales.units} units</span>
                                      <span>{money(sales.revenue)}</span>
                                    </div>
                                    <div className="mt-2 flex items-center gap-2">
                                      <span
                                        className={`border px-1.5 py-0.5 text-[7px] font-bold uppercase tracking-[0.12em] ${
                                          book.pdfUrl
                                            ? 'border-white/30 text-white'
                                            : 'border-dashed border-white/20 text-white/30'
                                        }`}
                                      >
                                        {book.pdfUrl ? 'PDF ready' : 'No PDF'}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                                <div className="mt-3 flex gap-2">
                                  <button
                                    onClick={() => setEditingCookbook(book)}
                                    className={`${ghostButton} flex-1 py-2.5`}
                                  >
                                    <Edit2 className="h-3.5 w-3.5" /> Edit
                                  </button>
                                  <button
                                    onClick={() => void handleDeleteCookbook(book.id)}
                                    className={`${ghostButton} flex-1 py-2.5`}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" /> Delete
                                  </button>
                                </div>
                              </article>
                            );
                          })}
                        </div>

                        <div className="hidden overflow-x-auto md:block">
                          <table className="w-full min-w-[720px] border-collapse text-left">
                            <thead>
                              <tr className="border-b border-white/10 text-[9px] uppercase tracking-[0.16em] text-white/35">
                                <th className="px-6 py-3.5 font-semibold">Publication</th>
                                <th className="px-4 py-3.5 font-semibold">Category</th>
                                <th className="px-4 py-3.5 font-semibold">Units</th>
                                <th className="px-4 py-3.5 font-semibold">Revenue</th>
                                <th className="px-4 py-3.5 font-semibold">Price</th>
                                <th className="px-4 py-3.5 font-semibold">Delivery</th>
                                <th className="px-6 py-3.5 text-right font-semibold">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/10">
                              {filteredCookbooks.map((book) => {
                                const sales = analytics.cookbookSales.get(book.id) ?? {
                                  units: 0,
                                  revenue: 0,
                                };
                                return (
                                  <tr key={book.id} className="group transition-colors hover:bg-white/[0.02]">
                                    <td className="px-6 py-4">
                                      <div className="flex items-center gap-3">
                                        <SmartImage
                                          src={book.image}
                                          alt=""
                                          className="h-14 w-10 flex-none object-cover"
                                        />
                                        <div className="min-w-0">
                                          <p className="truncate font-serif text-base">{book.title}</p>
                                          <p className="mt-0.5 text-[9px] uppercase tracking-[0.12em] text-white/30">
                                            {book.tag || book.category}
                                          </p>
                                        </div>
                                      </div>
                                    </td>
                                    <td className="px-4 py-4 text-[10px] uppercase tracking-[0.12em] text-white/45">
                                      {book.category}
                                    </td>
                                    <td className="px-4 py-4 font-mono text-xs text-white/55">
                                      {sales.units}
                                    </td>
                                    <td className="px-4 py-4 font-mono text-xs text-white/55">
                                      {money(sales.revenue)}
                                    </td>
                                    <td className="px-4 py-4 font-mono text-xs text-white">
                                      ₹{book.price.toLocaleString('en-IN')}
                                    </td>
                                    <td className="px-4 py-4">
                                      <span
                                        className={`border px-1.5 py-0.5 text-[7px] font-bold uppercase tracking-[0.12em] ${
                                          book.pdfUrl
                                            ? 'border-white/30 text-white'
                                            : 'border-dashed border-white/20 text-white/30'
                                        }`}
                                      >
                                        {book.pdfUrl ? 'PDF ready' : 'No PDF'}
                                      </span>
                                    </td>
                                    <td className="px-6 py-4">
                                      <div className="flex justify-end gap-2">
                                        <button
                                          onClick={() => setEditingCookbook(book)}
                                          className="flex h-8 w-8 items-center justify-center border border-white/10 text-white/40 transition-colors hover:border-white/40 hover:text-white"
                                          aria-label={`Edit ${book.title}`}
                                        >
                                          <Edit2 className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                          onClick={() => void handleDeleteCookbook(book.id)}
                                          className="flex h-8 w-8 items-center justify-center border border-white/10 text-white/40 transition-colors hover:border-white/40 hover:text-white"
                                          aria-label={`Delete ${book.title}`}
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}
                  </section>
                </div>
              )}

              {/* ---------------------------------------------------- Training */}
              {activeTab === 'training' && (
                <TrainingAdmin isDemo={isDemo} onUnseenChange={setTrainingUnseen} />
              )}

              {/* ------------------------------------------------ Site content */}
              {activeTab === 'members' && <MembersAdmin />}
              {activeTab === 'content' && <SiteContentAdmin isDemo={isDemo} />}

              {/* ------------------------------------------------- Diet plans */}
              {activeTab === 'dietPlans' && (
                <div className="space-y-8">
                  {(isAddingDietPlan || editingDietPlan) && (
                    <section className="border border-white/15 bg-[#0b0b0b]">
                      <div className="flex items-start justify-between gap-4 border-b border-white/10 p-5 md:p-7">
                        <div>
                          <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/40">
                            {editingDietPlan ? 'Edit plan' : 'New plan'}
                          </p>
                          <h2 className="mt-2 font-serif text-2xl">
                            {editingDietPlan ? editingDietPlan.title : 'Add a coaching plan'}
                          </h2>
                        </div>
                        <button
                          onClick={() => {
                            setEditingDietPlan(null);
                            setIsAddingDietPlan(false);
                          }}
                          className="text-white/40 transition-colors hover:text-white"
                          aria-label="Close plan form"
                        >
                          <X className="h-5 w-5" />
                        </button>
                      </div>
                      <form
                        key={editingDietPlan?.id ?? 'new-diet-plan'}
                        onSubmit={handleSaveDietPlan}
                        className="grid gap-5 p-5 md:grid-cols-2 md:p-7"
                      >
                        <div>
                          <label className={labelClass}>Plan title</label>
                          <input name="title" defaultValue={editingDietPlan?.title} required className={inputClass} />
                        </div>
                        <div>
                          <label className={labelClass}>Price (INR)</label>
                          <input
                            name="price"
                            type="number"
                            step="1"
                            min="0"
                            defaultValue={editingDietPlan?.price}
                            required
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>Period</label>
                          <input
                            name="period"
                            defaultValue={editingDietPlan?.period}
                            placeholder="quarter"
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>Badge</label>
                          <input
                            name="badge"
                            defaultValue={editingDietPlan?.badge}
                            placeholder="Entry level"
                            className={inputClass}
                          />
                        </div>
                        <div className="md:col-span-2">
                          <label className={labelClass}>Description</label>
                          <textarea
                            name="description"
                            defaultValue={editingDietPlan?.description}
                            required
                            rows={3}
                            className={`${inputClass} resize-none`}
                          />
                        </div>
                        <div className="md:col-span-2">
                          <label className={labelClass}>Image URL</label>
                          <input name="image" defaultValue={editingDietPlan?.image} className={inputClass} />
                        </div>
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            name="popular"
                            defaultChecked={editingDietPlan?.popular}
                            className="h-4 w-4 accent-white"
                          />
                          <span className="text-[10px] uppercase tracking-[0.12em] text-white/55">
                            Mark as popular
                          </span>
                        </div>
                        <div className="flex flex-col gap-2 sm:flex-row md:col-span-2">
                          <button type="submit" disabled={isSavingDietPlan} className={`${primaryButton} flex-1`}>
                            {isSavingDietPlan ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Save className="h-4 w-4" />
                            )}
                            {isSavingDietPlan ? 'Saving…' : 'Save plan'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingDietPlan(null);
                              setIsAddingDietPlan(false);
                            }}
                            className={`${ghostButton} flex-1`}
                          >
                            <X className="h-4 w-4" /> Cancel
                          </button>
                        </div>
                      </form>
                    </section>
                  )}

                  {dietPlans.length === 0 ? (
                    <div className="border border-white/10 bg-[#0b0b0b] px-6 py-16 text-center">
                      <Star className="mx-auto h-7 w-7 text-white/20" />
                      <p className="mt-4 font-serif text-xl text-white/55">No coaching plans yet.</p>
                      <p className="mt-2 text-[11px] text-white/30">Add the first plan to populate the catalog.</p>
                    </div>
                  ) : (
                    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                      {dietPlans.map((plan) => (
                        <article key={plan.id} className="group border border-white/10 bg-[#0b0b0b]">
                          <div className="relative h-40 overflow-hidden">
                            <SmartImage src={plan.image} alt="" className="h-full w-full object-cover" />
                            <div className="absolute inset-0 bg-gradient-to-t from-[#080808] via-[#080808]/20 to-transparent" />
                            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4">
                              <div>
                                {plan.badge && (
                                  <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-white/60">
                                    {plan.badge}
                                  </p>
                                )}
                                <h3 className="font-serif text-2xl leading-tight">{plan.title}</h3>
                              </div>
                              {plan.popular && (
                                <span className="bg-white px-2 py-0.5 text-[7px] font-bold uppercase tracking-[0.12em] text-[#080808]">
                                  Popular
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="p-4">
                            <div className="flex items-baseline justify-between gap-3">
                              <span className="font-serif text-2xl">
                                ₹{plan.price.toLocaleString('en-IN')}
                              </span>
                              <span className="text-[9px] uppercase tracking-[0.14em] text-white/35">
                                / {plan.period}
                              </span>
                            </div>
                            <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-white/40">
                              {plan.description}
                            </p>
                            <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                              <button
                                onClick={() => setEditingDietPlan(plan)}
                                className="inline-flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-white/45 transition-colors hover:text-white"
                              >
                                <Edit2 className="h-3 w-3" /> Edit
                              </button>
                              <button
                                onClick={() => void handleDeleteDietPlan(plan.id)}
                                className="flex h-8 w-8 items-center justify-center border border-white/10 text-white/35 transition-colors hover:border-white/40 hover:text-white"
                                aria-label={`Delete ${plan.title}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* --------------------------------------------------- Schedules */}
              {activeTab === 'schedules' && (
                <div className="space-y-8">
                  {(isAddingEvent || editingEvent) && (
                    <section className="border border-white/15 bg-[#0b0b0b]">
                      <div className="flex items-start justify-between gap-4 border-b border-white/10 p-5 md:p-7">
                        <div>
                          <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/40">
                            {editingEvent ? 'Edit schedule' : 'New schedule'}
                          </p>
                          <h2 className="mt-2 font-serif text-2xl">
                            {editingEvent ? editingEvent.title : 'Publish a session'}
                          </h2>
                        </div>
                        <button
                          onClick={() => {
                            setEditingEvent(null);
                            setIsAddingEvent(false);
                          }}
                          className="text-white/40 transition-colors hover:text-white"
                          aria-label="Close schedule form"
                        >
                          <X className="h-5 w-5" />
                        </button>
                      </div>
                      <form
                        key={editingEvent?.id ?? 'new-event'}
                        onSubmit={handleSaveEvent}
                        className="grid gap-5 p-5 md:grid-cols-2 md:p-7"
                      >
                        <div className="md:col-span-2">
                          <label className={labelClass}>Session title</label>
                          <input name="title" defaultValue={editingEvent?.title} required className={inputClass} />
                        </div>
                        <div>
                          <label className={labelClass}>Day</label>
                          <input
                            name="date"
                            defaultValue={editingEvent?.date}
                            placeholder="28"
                            required
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>Month</label>
                          <input
                            name="month"
                            defaultValue={editingEvent?.month}
                            placeholder="MAY"
                            required
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>Time range</label>
                          <input
                            name="time"
                            defaultValue={editingEvent?.time}
                            placeholder="6:00 PM IST"
                            required
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>Service tag</label>
                          <input
                            name="tag"
                            defaultValue={editingEvent?.tag}
                            placeholder="Nutrition workshop"
                            className={inputClass}
                          />
                        </div>
                        <div className="md:col-span-2">
                          <label className={labelClass}>Description</label>
                          <textarea
                            name="description"
                            defaultValue={editingEvent?.description}
                            required
                            rows={3}
                            className={`${inputClass} resize-none`}
                          />
                        </div>
                        <div className="md:col-span-2">
                          <label className={labelClass}>Image URL</label>
                          <input name="image" defaultValue={editingEvent?.image} className={inputClass} />
                        </div>
                        <div className="flex flex-col gap-2 sm:flex-row md:col-span-2">
                          <button type="submit" disabled={isSavingEvent} className={`${primaryButton} flex-1`}>
                            {isSavingEvent ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Save className="h-4 w-4" />
                            )}
                            {isSavingEvent ? 'Publishing…' : 'Publish schedule'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEvent(null);
                              setIsAddingEvent(false);
                            }}
                            className={`${ghostButton} flex-1`}
                          >
                            <X className="h-4 w-4" /> Cancel
                          </button>
                        </div>
                      </form>
                    </section>
                  )}

                  {events.length === 0 ? (
                    <div className="border border-white/10 bg-[#0b0b0b] px-6 py-16 text-center">
                      <CalendarDays className="mx-auto h-7 w-7 text-white/20" />
                      <p className="mt-4 font-serif text-xl text-white/55">No schedules yet.</p>
                      <p className="mt-2 text-[11px] text-white/30">Publish the first session to populate the feed.</p>
                    </div>
                  ) : (
                    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                      {events.map((event) => (
                        <article key={event.id} className="group border border-white/10 bg-[#0b0b0b]">
                          <div className="relative h-40 overflow-hidden">
                            <SmartImage src={event.image} alt="" className="h-full w-full object-cover" />
                            <div className="absolute inset-0 bg-gradient-to-t from-[#080808] via-[#080808]/20 to-transparent" />
                            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4">
                              <div>
                                <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-white/60">
                                  {event.tag}
                                </p>
                                <h3 className="font-serif text-2xl leading-tight">
                                  {event.date} {event.month}
                                </h3>
                              </div>
                              <span className="border border-white/25 px-2 py-0.5 text-[8px] uppercase tracking-[0.12em] text-white/60">
                                {event.time}
                              </span>
                            </div>
                          </div>
                          <div className="p-4">
                            <h4 className="line-clamp-1 font-serif text-lg">{event.title}</h4>
                            <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-white/40">
                              {event.description}
                            </p>
                            <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                              <button
                                onClick={() => setEditingEvent(event)}
                                className="inline-flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-white/45 transition-colors hover:text-white"
                              >
                                <Edit2 className="h-3 w-3" /> Edit
                              </button>
                              <button
                                onClick={() => void handleDeleteEvent(event.id)}
                                className="flex h-8 w-8 items-center justify-center border border-white/10 text-white/35 transition-colors hover:border-white/40 hover:text-white"
                                aria-label={`Delete ${event.title}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ---------------------------------------------------- Services */}
              {activeTab === 'services' && <ServicesAdmin isDemo={isDemo} />}

              {/* -------------------------------------------------- Subscribers */}
              {activeTab === 'subscribers' && (
                <div className="space-y-8">
                  <div className="grid gap-px overflow-hidden border border-white/10 bg-white/10 sm:grid-cols-3">
                    {[
                      ['Total', subscribers.length, 'Everyone on the ledger'],
                      ['Active', activeSubscribers, 'Receiving mail'],
                      [
                        'Unsubscribed',
                        subscribers.length - activeSubscribers,
                        'Opted out or suppressed',
                      ],
                    ].map(([label, value, hint]) => (
                      <div key={String(label)} className="bg-[#080808] p-5">
                        <p className="text-[9px] uppercase tracking-[0.18em] text-white/35">{label}</p>
                        <p className="mt-2 font-serif text-3xl">{value}</p>
                        <p className="mt-1 text-[9px] text-white/30">{hint}</p>
                      </div>
                    ))}
                  </div>

                  <section className="border border-white/10 bg-[#0b0b0b]">
                    <div className="flex flex-col gap-4 border-b border-white/10 p-5 md:flex-row md:items-end md:justify-between md:p-7">
                      <div>
                        <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/40">
                          Mailing list
                        </p>
                        <h2 className="mt-2 font-serif text-2xl">Subscribers</h2>
                        <p className="mt-1 text-[11px] text-white/40">
                          {filteredSubscribers.length} of {subscribers.length} records
                        </p>
                      </div>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <div className="relative sm:w-64">
                          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/25" />
                          <input
                            value={subscriberSearch}
                            onChange={(event) => setSubscriberSearch(event.target.value)}
                            placeholder="Search email"
                            className="w-full border border-white/15 bg-[#080808] py-2.5 pl-9 pr-3 text-xs text-white placeholder:text-white/25 focus:border-white focus:outline-none"
                          />
                        </div>
                        <div className="flex border border-white/15">
                          {(
                            [
                              ['all', 'All'],
                              ['Active', 'Active'],
                              ['Unsubscribed', 'Opted out'],
                            ] as Array<['all' | 'Active' | 'Unsubscribed', string]>
                          ).map(([id, label]) => (
                            <button
                              key={id}
                              onClick={() => setSubscriberFilter(id)}
                              className={`px-3 py-2.5 text-[9px] font-bold uppercase tracking-[0.12em] transition-colors ${
                                subscriberFilter === id
                                  ? 'bg-white text-[#080808]'
                                  : 'text-white/45 hover:text-white'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {filteredSubscribers.length === 0 ? (
                      <div className="px-6 py-16 text-center">
                        <Mail className="mx-auto h-7 w-7 text-white/20" />
                        <p className="mt-4 font-serif text-xl text-white/55">
                          {subscribers.length === 0 ? 'No subscribers yet.' : 'No records match this view.'}
                        </p>
                        <p className="mt-2 text-[11px] text-white/30">
                          New signups appear here automatically.
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="divide-y divide-white/10 md:hidden">
                          {filteredSubscribers.map((subscriber) => (
                            <div key={subscriber.id} className="p-4">
                              <div className="flex items-center gap-3">
                                <div className="flex h-9 w-9 flex-none items-center justify-center border border-white/15 font-serif text-lg">
                                  {subscriber.email.charAt(0).toUpperCase()}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm text-white">{subscriber.email}</p>
                                  <p className="mt-0.5 font-mono text-[10px] text-white/35">
                                    {subscriber.date}
                                  </p>
                                </div>
                                <span
                                  className={`border px-2 py-0.5 text-[8px] font-bold uppercase tracking-[0.12em] ${
                                    subscriber.status === 'Active'
                                      ? 'border-white/30 text-white'
                                      : 'border-dashed border-white/20 text-white/35'
                                  }`}
                                >
                                  {subscriber.status}
                                </span>
                              </div>
                              <div className="mt-3 flex gap-2">
                                <button
                                  onClick={() => void handleToggleSubscriberStatus(subscriber)}
                                  className={`${ghostButton} flex-1 py-2.5`}
                                >
                                  {subscriber.status === 'Active' ? 'Unsubscribe' : 'Reactivate'}
                                </button>
                                <button
                                  onClick={() => void handleDeleteSubscriber(subscriber.id)}
                                  className={`${ghostButton} flex-1 py-2.5`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" /> Remove
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="hidden overflow-x-auto md:block">
                          <table className="w-full min-w-[640px] border-collapse text-left">
                            <thead>
                              <tr className="border-b border-white/10 text-[9px] uppercase tracking-[0.16em] text-white/35">
                                <th className="px-6 py-3.5 font-semibold">Email</th>
                                <th className="px-4 py-3.5 font-semibold">Joined</th>
                                <th className="px-4 py-3.5 font-semibold">Status</th>
                                <th className="px-6 py-3.5 text-right font-semibold">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/10">
                              {filteredSubscribers.map((subscriber) => (
                                <tr key={subscriber.id} className="transition-colors hover:bg-white/[0.02]">
                                  <td className="px-6 py-4">
                                    <div className="flex items-center gap-3">
                                      <div className="flex h-8 w-8 items-center justify-center border border-white/15 font-serif text-base">
                                        {subscriber.email.charAt(0).toUpperCase()}
                                      </div>
                                      <span className="text-sm text-white">{subscriber.email}</span>
                                    </div>
                                  </td>
                                  <td className="px-4 py-4 font-mono text-[10px] text-white/40">
                                    {subscriber.date}
                                  </td>
                                  <td className="px-4 py-4">
                                    <span
                                      className={`border px-2 py-0.5 text-[8px] font-bold uppercase tracking-[0.12em] ${
                                        subscriber.status === 'Active'
                                          ? 'border-white/30 text-white'
                                          : 'border-dashed border-white/20 text-white/35'
                                      }`}
                                    >
                                      {subscriber.status}
                                    </span>
                                  </td>
                                  <td className="px-6 py-4">
                                    <div className="flex justify-end gap-2">
                                      <button
                                        onClick={() => void handleToggleSubscriberStatus(subscriber)}
                                        className="border border-white/10 px-3 py-2 text-[8px] font-bold uppercase tracking-[0.12em] text-white/40 transition-colors hover:border-white/40 hover:text-white"
                                      >
                                        {subscriber.status === 'Active' ? 'Unsubscribe' : 'Reactivate'}
                                      </button>
                                      <button
                                        onClick={() => void handleDeleteSubscriber(subscriber.id)}
                                        className="flex h-8 w-8 items-center justify-center border border-white/10 text-white/35 transition-colors hover:border-white/40 hover:text-white"
                                        aria-label={`Remove ${subscriber.email}`}
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}
                  </section>
                </div>
              )}

              {/* ---------------------------------------------------- Settings */}
              {activeTab === 'settings' && (
                <div className="space-y-8">
                  <section className="border border-white/10 bg-[#0b0b0b]">
                    <div className="flex flex-col gap-3 border-b border-white/10 p-5 md:flex-row md:items-end md:justify-between md:p-7">
                      <div>
                        <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/40">
                          Integrations
                        </p>
                        <h2 className="mt-2 font-serif text-2xl">Service health</h2>
                        <p className="mt-1 text-[11px] text-white/40">
                          Server-side checks. Secret values are never returned to the browser.
                        </p>
                      </div>
                      {adminStatus?.checkedAt && (
                        <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-white/30">
                          Checked{' '}
                          {new Date(adminStatus.checkedAt).toLocaleTimeString('en-US', {
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </span>
                      )}
                    </div>

                    {statusLoading ? (
                      <div className="space-y-3 p-5 md:p-7" aria-busy="true">
                        <LoadingLabel label="Loading service health" />
                        <Skeleton className="h-4 w-1/3" />
                        <SkeletonRows rows={5} rowClassName="h-12" />
                      </div>
                    ) : statusError ? (
                      <div className="p-5 md:p-7">
                        <div className="flex items-start gap-3 border border-dashed border-white/25 px-4 py-3">
                          <AlertTriangle className="mt-0.5 h-4 w-4 flex-none text-white/50" />
                          <div>
                            <p className="text-[11px] leading-relaxed text-white/55">{statusError}</p>
                            <p className="mt-2 text-[10px] leading-relaxed text-white/35">
                              The status endpoint requires an admin session and
                              SUPABASE_SERVICE_ROLE_KEY. The public site can still be in live mode
                              while this check is unavailable.
                            </p>
                          </div>
                        </div>
                      </div>
                    ) : adminStatus ? (
                      <div className="divide-y divide-white/10">
                        {[
                          {
                            label: 'Supabase project URL',
                            ok: adminStatus.supabaseUrl,
                            detail: 'NEXT_PUBLIC_SUPABASE_URL',
                          },
                          {
                            label: 'Supabase anon key',
                            ok: adminStatus.supabaseAnonKey,
                            detail: 'NEXT_PUBLIC_SUPABASE_ANON_KEY',
                          },
                          {
                            label: 'Service role key',
                            ok: adminStatus.serviceRole,
                            detail: 'Server-side admin verification & writes',
                          },
                          {
                            label: 'Razorpay key',
                            ok: adminStatus.razorpayKey,
                            detail:
                              adminStatus.razorpayMode === 'live'
                                ? 'Live mode'
                                : adminStatus.razorpayMode === 'test'
                                  ? 'Test mode'
                                  : 'Not configured',
                          },
                          {
                            label: 'Razorpay secret',
                            ok: adminStatus.razorpaySecret,
                            detail: 'Server-side signature verification',
                          },
                          {
                            label: 'Google Drive',
                            ok: adminStatus.googleDrive,
                            detail: 'OAuth PDF delivery & uploads',
                          },
                          {
                            label: 'Admin verification',
                            ok: adminStatus.adminVerification,
                            detail: 'Supabase URL + service role present',
                          },
                        ].map((row) => (
                          <div
                            key={row.label}
                            className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between md:px-7"
                          >
                            <div>
                              <p className="text-sm text-white">{row.label}</p>
                              <p className="mt-0.5 text-[9px] uppercase tracking-[0.12em] text-white/30">
                                {row.detail}
                              </p>
                            </div>
                            <StatusChip
                              ok={row.ok}
                              label={
                                row.label === 'Razorpay key' && row.ok
                                  ? adminStatus.razorpayMode === 'live'
                                    ? 'Live'
                                    : 'Test mode'
                                  : undefined
                              }
                            />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="px-5 py-14 text-center md:px-7">
                        <ShieldCheck className="mx-auto h-6 w-6 text-white/20" />
                        <p className="mt-3 font-serif text-lg text-white/50">
                          Status has not been checked yet.
                        </p>
                      </div>
                    )}
                  </section>

                  <section className="border border-white/10 bg-[#0b0b0b]">
                    <div className="flex flex-col gap-3 border-b border-white/10 p-5 md:flex-row md:items-end md:justify-between md:p-7">
                      <div>
                        <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/40">
                          Database
                        </p>
                        <h2 className="mt-2 font-serif text-2xl">Schema readiness</h2>
                        <p className="mt-1 text-[11px] text-white/40">
                          Every required table is queried server-side. Missing tables keep the site
                          on sample data and block live writes.
                        </p>
                      </div>
                      {adminStatus?.schema && (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="border border-white/15 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.12em] text-white/55">
                            {adminStatus.schema.filter((check) => check.status === 'ok').length} /{' '}
                            {adminStatus.schema.length} ready
                          </span>
                          {adminStatus.schema.some((check) => check.status !== 'ok') && (
                            <span className="border border-white/30 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.12em] text-white/75">
                              {adminStatus.schema.filter((check) => check.status !== 'ok').length}{' '}
                              blocked
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {statusLoading ? (
                      <div className="space-y-3 p-5 md:p-7" aria-busy="true">
                        <LoadingLabel label="Loading schema readiness" />
                        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                          {Array.from({ length: 6 }).map((_, index) => (
                            <Skeleton key={index} className="h-12 w-full" />
                          ))}
                        </div>
                      </div>
                    ) : statusError ? (
                      <div className="px-5 py-6 md:px-7">
                        <p className="text-[11px] leading-relaxed text-white/40">
                          Schema checks run inside the status endpoint. Resolve the service health
                          error above to see table readiness.
                        </p>
                      </div>
                    ) : adminStatus?.schema ? (
                      <div className="p-5 md:p-7">
                        <div className="grid gap-px overflow-hidden border border-white/10 bg-white/10 sm:grid-cols-2 xl:grid-cols-3">
                          {adminStatus.schema.map((check) => (
                            <div
                              key={check.table}
                              className="flex items-center justify-between gap-3 bg-[#080808] px-4 py-3"
                            >
                              <div className="min-w-0">
                                <p className="truncate font-mono text-[11px] text-white/70">
                                  {check.table}
                                </p>
                                {check.status === 'error' && check.message && (
                                  <p
                                    className="mt-0.5 truncate text-[9px] text-white/35"
                                    title={check.message}
                                  >
                                    {check.message}
                                  </p>
                                )}
                              </div>
                              <StatusChip
                                ok={check.status === 'ok'}
                                label={
                                  check.status === 'ok'
                                    ? 'Ready'
                                    : check.status === 'missing'
                                      ? 'Missing'
                                      : 'Error'
                                }
                              />
                            </div>
                          ))}
                        </div>

                        {adminStatus.schema.some((check) => check.status !== 'ok') ? (
                          <div className="mt-5 flex flex-col gap-4 border border-dashed border-white/25 p-4 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex items-start gap-3">
                              <AlertTriangle className="mt-0.5 h-4 w-4 flex-none text-white/50" />
                              <div>
                                <p className="text-sm text-white">
                                  Apply the schema to unlock live mode
                                </p>
                                <p className="mt-1 max-w-xl text-[11px] leading-relaxed text-white/45">
                                  Open the Supabase SQL editor, run{' '}
                                  <span className="font-mono text-white/70">
                                    scripts/supabase-schema.sql
                                  </span>
                                  , then re-check. Until then the storefront stays on sample data
                                  and training, inquiry, and catalog writes are disabled.
                                </p>
                              </div>
                            </div>
                            <div className="flex flex-none flex-wrap gap-2">
                              <button
                                onClick={() => void copyText('scripts/supabase-schema.sql', 'Schema path')}
                                className={ghostButton}
                              >
                                <Copy className="h-3.5 w-3.5" /> Copy path
                              </button>
                              <button
                                onClick={() => void loadAdminStatus()}
                                className={ghostButton}
                              >
                                <RefreshCw className="h-3.5 w-3.5" /> Re-check
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className="mt-4 flex items-center gap-2 text-[11px] text-white/45">
                            <CheckCircle2 className="h-3.5 w-3.5 text-white/60" />
                            All required tables responded. Live reads and writes are available.
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="px-5 py-10 text-center text-[11px] text-white/35">
                        This deployment does not report schema status yet.
                      </div>
                    )}
                  </section>

                  <div className="grid gap-8 lg:grid-cols-2">
                    <section className="border border-white/10 bg-[#0b0b0b]">
                      <div className="border-b border-white/10 p-5">
                        <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/40">
                          Gateway
                        </p>
                        <h2 className="mt-2 font-serif text-2xl">Endpoints</h2>
                      </div>
                      <div className="divide-y divide-white/10">
                        {[
                          ['Order creation', 'POST /api/create-order'],
                          ['Payment verification', 'POST /api/verify-payment'],
                          ['Training order', 'POST /api/training/create-order'],
                          ['Training verification', 'POST /api/training/verify'],
                          ['Training release', 'POST /api/training/release'],
                          ['Training refund', 'POST /api/training/refund'],
                          ['Admin status', 'GET /api/admin/status'],
                        ].map(([label, endpoint]) => (
                          <div key={endpoint} className="flex items-center gap-3 px-5 py-3">
                            <div className="min-w-0 flex-1">
                              <p className="text-[10px] uppercase tracking-[0.12em] text-white/35">
                                {label}
                              </p>
                              <p className="mt-0.5 truncate font-mono text-[11px] text-white/60">
                                {endpoint}
                              </p>
                            </div>
                            <button
                              onClick={() => void copyText(endpoint, 'Endpoint')}
                              className="flex h-8 w-8 flex-none items-center justify-center border border-white/10 text-white/35 transition-colors hover:border-white/40 hover:text-white"
                              aria-label={`Copy ${endpoint}`}
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </section>

                    <section className="border border-white/10 bg-[#0b0b0b]">
                      <div className="border-b border-white/10 p-5">
                        <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/40">
                          Environment
                        </p>
                        <h2 className="mt-2 font-serif text-2xl">Runtime</h2>
                      </div>
                      <div className="divide-y divide-white/10">
                        {[
                          ['Catalog mode', isDemo ? 'Sample data' : 'Live Supabase'],
                          ['Admin', user?.email ?? 'Signed-in admin'],
                          ['Cookbooks', String(cookbooks.length)],
                          ['Coaching plans', String(dietPlans.length)],
                          ['Schedules', String(events.length)],
                          ['Subscribers', String(subscribers.length)],
                          ['Training bookings', String(trainingBookings.length)],
                          ['Deposits held', money(trainingSummary.depositsHeld)],
                        ].map(([label, value]) => (
                          <div
                            key={label}
                            className="flex items-center justify-between gap-3 px-5 py-3"
                          >
                            <span className="text-[10px] uppercase tracking-[0.12em] text-white/35">
                              {label}
                            </span>
                            <span className="max-w-[60%] truncate text-right text-[11px] text-white/65">
                              {value}
                            </span>
                          </div>
                        ))}
                      </div>
                    </section>
                  </div>

                  <section className="border border-white/10 bg-[#0b0b0b] p-5 md:p-7">
                    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                      <div>
                        <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-white/40">
                          Records
                        </p>
                        <h2 className="mt-2 font-serif text-2xl">Data & exports</h2>
                        <p className="mt-1 max-w-xl text-[11px] leading-relaxed text-white/40">
                          Purchases and training refunds are recorded server-side. Legacy ₹199
                          deposits are refunded after attendance; the current consultation fee
                          becomes membership credit. No-shows and cancellations forfeit the fee.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button onClick={handleExportRevenue} className={ghostButton}>
                          <Download className="h-3.5 w-3.5" /> Revenue CSV
                        </button>
                        <button onClick={exportSubscribers} className={ghostButton}>
                          <Download className="h-3.5 w-3.5" /> Subscribers CSV
                        </button>
                        <button onClick={() => openSection('training')} className={primaryButton}>
                          <CalendarDays className="h-3.5 w-3.5" /> Training desk
                        </button>
                      </div>
                    </div>
                    <div className="mt-5 grid gap-px overflow-hidden border border-white/10 bg-white/10 sm:grid-cols-2 xl:grid-cols-4">
                      {[
                        ['Paid orders', analytics.orderCount.toLocaleString('en-IN')],
                        ['Lifetime revenue', money(analytics.totalRevenue)],
                        ['Units sold', analytics.unitsSold.toLocaleString('en-IN')],
                        ['Active subscribers', activeSubscribers.toLocaleString('en-IN')],
                      ].map(([label, value]) => (
                        <div key={label} className="bg-[#080808] p-4">
                          <p className="text-[9px] uppercase tracking-[0.14em] text-white/30">
                            {label}
                          </p>
                          <p className="mt-2 font-serif text-2xl">{value}</p>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              )}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
