-- ============================================================================
-- Saketh Krishna — Supabase schema + Row Level Security
-- Run this in the Supabase SQL editor (Dashboard → SQL → New query).
--
-- Column names are intentionally lower-case (e.g. `pdfurl`, `tagcolor`) to
-- match the app's write path. The client normalizes them to camelCase on read.
-- ============================================================================

create extension if not exists pgcrypto;

-- ============================================================================
-- TABLES
-- ============================================================================

create table if not exists cookbooks (
  id text primary key,
  title text not null,
  description text,
  price numeric not null default 0,
  oldprice numeric,
  image text,
  category text,
  features text[],
  pdfurl text,
  tag text,
  macros text,
  created_at timestamptz not null default now()
);

create table if not exists events (
  id text primary key,
  title text not null,
  description text,
  date text,
  month text,
  time text,
  tag text,
  image text,
  joined int not null default 0,
  tagcolor text,
  level text
);

create table if not exists dietplans (
  id text primary key,
  title text not null,
  description text,
  price numeric not null default 0,
  period text,
  image text,
  badge text,
  popular boolean not null default false
);

create table if not exists subscribers (
  id text primary key,
  email text unique not null,
  date text,
  status text not null default 'Active'
);

create table if not exists admins (
  user_id text primary key,
  email text unique not null,
  role text not null default 'admin',
  created_at timestamptz not null default now()
);

-- Orders recorded after a verified Razorpay payment.
create table if not exists purchases (
  id text primary key,
  user_id text not null,
  cookbook_id text not null,
  title text not null,
  image text,
  pdf_url text,
  price numeric,
  quantity int not null default 1,
  amount_paid numeric not null default 0,
  currency text not null default 'INR',
  razorpay_order_id text,
  razorpay_payment_id text,
  status text not null default 'paid',
  purchased_at timestamptz not null default now()
);

create index if not exists purchases_user_id_idx on purchases (user_id);
create index if not exists purchases_order_id_idx on purchases (razorpay_order_id);

-- Generic products: diet plans, coaching tiers, consultations, and courses
-- share the purchases table. Cookbook rows keep cookbook_id; everything else
-- uses product_kind/product_id with a null cookbook_id.
alter table purchases add column if not exists product_kind text not null default 'cookbook';
alter table purchases add column if not exists product_id text;
alter table purchases alter column cookbook_id drop not null;
update purchases set product_id = cookbook_id where product_id is null and cookbook_id is not null;
create index if not exists purchases_product_idx on purchases (product_kind, product_id);

-- 1:1 coaching consultation requests.
create table if not exists bookings (
  id text primary key,
  user_id text not null,
  name text not null,
  email text not null,
  plan text,
  session_date text not null,
  session_time text not null,
  status text not null default 'confirmed',
  created_at timestamptz not null default now()
);

create index if not exists bookings_user_id_idx on bookings (user_id);

-- Service inquiries (restaurant consulting, recipe development, custom work).
create table if not exists inquiries (
  id text primary key,
  user_id text not null,
  name text not null,
  email text not null,
  service text not null,
  budget text,
  message text,
  status text not null default 'new',
  created_at timestamptz not null default now()
);
create index if not exists inquiries_user_id_idx on inquiries (user_id);

-- Purchasable 1:1 coaching tiers (1 / 3 / 6 months).
create table if not exists coaching_plans (
  id text primary key,
  title text not null,
  description text,
  price numeric not null default 0,
  duration_months int not null default 1,
  image text,
  badge text,
  popular boolean not null default false,
  created_at timestamptz not null default now()
);

-- Paid single-session consultations (nutrition, cooking, meal prep, grocery).
create table if not exists consultations (
  id text primary key,
  title text not null,
  description text,
  price numeric not null default 0,
  duration text,
  image text,
  created_at timestamptz not null default now()
);

-- Self-paced video courses (meal prep course).
create table if not exists courses (
  id text primary key,
  title text not null,
  description text,
  price numeric not null default 0,
  image text,
  tag text,
  features text[],
  created_at timestamptz not null default now()
);

-- ============================================================================
-- HELPER: is_admin()
-- SECURITY DEFINER so it can read the `admins` table without triggering RLS
-- recursion. Search path is pinned for safety.
-- ============================================================================

create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid()::text);
$$;

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================

alter table cookbooks   enable row level security;
alter table events      enable row level security;
alter table dietplans   enable row level security;
alter table inquiries   enable row level security;
alter table coaching_plans enable row level security;
alter table consultations  enable row level security;
alter table courses        enable row level security;
alter table subscribers enable row level security;
alter table admins      enable row level security;
alter table purchases   enable row level security;
alter table bookings    enable row level security;

-- ---------- Cookbooks: public read, admin write ----------
drop policy if exists "cookbooks_read"   on cookbooks;
drop policy if exists "cookbooks_write"  on cookbooks;
create policy "cookbooks_read"  on cookbooks for select using (true);
create policy "cookbooks_write" on cookbooks for all
  using (public.is_admin()) with check (public.is_admin());

-- ---------- Events: public read, admin write ----------
drop policy if exists "events_read"  on events;
drop policy if exists "events_write" on events;
create policy "events_read"  on events for select using (true);
create policy "events_write" on events for all
  using (public.is_admin()) with check (public.is_admin());

-- ---------- Diet plans: public read, admin write ----------
drop policy if exists "dietplans_read"  on dietplans;
drop policy if exists "dietplans_write" on dietplans;
create policy "dietplans_read"  on dietplans for select using (true);
create policy "dietplans_write" on dietplans for all
  using (public.is_admin()) with check (public.is_admin());

-- ---------- Coaching plans / consultations / courses: public read, admin write ----------
drop policy if exists "coaching_plans_read"  on coaching_plans;
drop policy if exists "coaching_plans_write" on coaching_plans;
create policy "coaching_plans_read"  on coaching_plans for select using (true);
create policy "coaching_plans_write" on coaching_plans for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "consultations_read"  on consultations;
drop policy if exists "consultations_write" on consultations;
create policy "consultations_read"  on consultations for select using (true);
create policy "consultations_write" on consultations for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "courses_read"  on courses;
drop policy if exists "courses_write" on courses;
create policy "courses_read"  on courses for select using (true);
create policy "courses_write" on courses for all
  using (public.is_admin()) with check (public.is_admin());

-- ---------- Subscribers: self-service join, admin-only management ----------
drop policy if exists "subscribers_insert" on subscribers;
drop policy if exists "subscribers_manage" on subscribers;
create policy "subscribers_insert" on subscribers for insert
  with check (status in ('Active', 'Unsubscribed'));
create policy "subscribers_manage" on subscribers for select
  using (public.is_admin());
-- (update/delete are admin-only and are covered by the catch-all below)
drop policy if exists "subscribers_update" on subscribers;
drop policy if exists "subscribers_delete" on subscribers;
create policy "subscribers_update" on subscribers for update
  using (public.is_admin()) with check (public.is_admin());
create policy "subscribers_delete" on subscribers for delete
  using (public.is_admin());

-- ---------- Admins: read own row; whitelisted emails may bootstrap ----------
drop policy if exists "admins_read"    on admins;
drop policy if exists "admins_create"  on admins;
drop policy if exists "admins_manage"  on admins;
create policy "admins_read" on admins for select
  using (auth.uid()::text = user_id);
create policy "admins_create" on admins for insert
  with check (
    auth.uid()::text = user_id
    and lower(email) = lower(auth.jwt() ->> 'email')
    and role = 'admin'
    and lower(auth.jwt() ->> 'email') in (
      'sakethkrishna.work@gmail.com',
      'gokulkannan0205@gmail.com',
      'akashkohli1818@gmail.com'
    )
  );
create policy "admins_manage" on admins for all
  using (public.is_admin()) with check (public.is_admin());

-- ---------- Purchases: users own their rows, admins read all ----------
drop policy if exists "purchases_read"   on purchases;
drop policy if exists "purchases_insert" on purchases;
drop policy if exists "purchases_update" on purchases;
create policy "purchases_read" on purchases for select
  using (auth.uid()::text = user_id or public.is_admin());
drop policy if exists "purchases_delete" on purchases;
drop policy if exists "purchases_write" on purchases;
drop policy if exists "purchases_manage" on purchases;
drop policy if exists "purchases_deny_insert" on purchases;
drop policy if exists "purchases_deny_update" on purchases;
drop policy if exists "purchases_deny_delete" on purchases;
create policy "purchases_deny_insert" on purchases as restrictive for insert to anon, authenticated
  with check (false);
create policy "purchases_deny_update" on purchases as restrictive for update to anon, authenticated
  using (false) with check (false);
create policy "purchases_deny_delete" on purchases as restrictive for delete to anon, authenticated
  using (false);
revoke insert, update, delete, truncate, references, trigger on table public.purchases from public, anon, authenticated;
grant select on table public.purchases to authenticated;
grant select, insert, update, delete on table public.purchases to service_role;

-- ---------- Bookings: users own their rows, admins read all ----------
drop policy if exists "bookings_read"   on bookings;

-- ---------- Inquiries: users file their own, admins read all ----------
drop policy if exists "inquiries_insert" on inquiries;
drop policy if exists "inquiries_read"   on inquiries;
drop policy if exists "inquiries_manage" on inquiries;
create policy "inquiries_insert" on inquiries for insert
  with check (auth.uid()::text = user_id);
create policy "inquiries_read" on inquiries for select
  using (auth.uid()::text = user_id or public.is_admin());
create policy "inquiries_manage" on inquiries for all
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "bookings_insert" on bookings;
drop policy if exists "bookings_update" on bookings;
create policy "bookings_read" on bookings for select
  using (auth.uid()::text = user_id or public.is_admin());
create policy "bookings_insert" on bookings for insert
  with check (auth.uid()::text = user_id);
create policy "bookings_update" on bookings for update
  using (public.is_admin()) with check (public.is_admin());

-- ============================================================================
-- RPC: increment_event_joined(event_uuid)
-- Lets a signed-in user bump the "joined" counter for a workshop. The events
-- table itself is admin-write-only, so this SECURITY DEFINER function is the
-- safe way to expose a single, narrow mutation.
-- ============================================================================

create or replace function public.increment_event_joined(event_uuid text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.events
     set joined = joined + 1
   where id = event_uuid;
end;
$$;

grant execute on function public.increment_event_joined(text) to anon, authenticated;

-- ============================================================================
-- TRAINING: consultation slots + ₹299 consultation credit
-- Separate from the legacy `bookings` table. Public visitors read published
-- availability and pay a fixed ₹299 fee; only admins read bookings and mark
-- attendance. Legacy ₹199 bookings retain their refundable policy.
-- ============================================================================

create table if not exists training_slots (
  id text primary key,
  coach_id text not null default 'akash'
    check (coach_id in ('akash', 'saketh')),
  slot_date date not null,
  slot_time text not null,
  status text not null default 'open'
    check (status in ('open', 'held', 'booked', 'closed')),
  hold_expires_at timestamptz,
  created_at timestamptz not null default now(),
  unique (coach_id, slot_date, slot_time)
);

create index if not exists training_slots_date_idx on training_slots (slot_date);
create index if not exists training_slots_coach_date_idx on training_slots (coach_id, slot_date);
create index if not exists training_slots_status_idx on training_slots (status);

create table if not exists training_bookings (
  id text primary key,
  user_id text,
  coach_id text not null default 'akash'
    check (coach_id in ('akash', 'saketh')),
  package_id text not null,
  package_title text not null,
  client_name text not null,
  phone text not null,
  session_date date not null,
  session_time text not null,
  deposit_amount integer not null default 299,
  currency text not null default 'INR',
  razorpay_order_id text unique,
  razorpay_payment_id text,
  status text not null default 'pending_payment'
    check (status in ('pending_payment', 'confirmed', 'attended', 'no_show', 'cancelled')),
  admin_seen boolean not null default false,
  refund_status text not null default 'not_due'
    check (refund_status in ('not_due', 'due', 'refunded', 'forfeited')),
  refund_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists training_bookings_created_idx on training_bookings (created_at desc);
create index if not exists training_bookings_coach_created_idx on training_bookings (coach_id, created_at desc);
create index if not exists training_bookings_status_idx on training_bookings (status);
create index if not exists training_bookings_unseen_idx on training_bookings (admin_seen, status);

alter table training_slots    enable row level security;
alter table training_bookings enable row level security;

-- Availability is public; only admins publish or close slots.
drop policy if exists "training_slots_read"  on training_slots;
drop policy if exists "training_slots_write" on training_slots;
create policy "training_slots_read" on training_slots for select using (true);
create policy "training_slots_write" on training_slots for all
  using (public.is_admin()) with check (public.is_admin());

-- Bookings contain client phone numbers: admins only. The public booking flow
-- writes through the server (service role) and never needs direct table access.
drop policy if exists "training_bookings_admin_read"  on training_bookings;
drop policy if exists "training_bookings_admin_write" on training_bookings;
create policy "training_bookings_admin_read" on training_bookings for select
  using (public.is_admin());
create policy "training_bookings_admin_write" on training_bookings for all
  using (public.is_admin()) with check (public.is_admin());

-- Realtime so the admin badge and booking list update the moment a deposit is
-- confirmed. Guarded because the publication may not exist on self-hosted setups.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'training_bookings'
     )
  then
    execute 'alter publication supabase_realtime add table public.training_bookings';
  end if;
end;
$$;

-- ============================================================================
-- CONTENT CMS + TRAINING PACKAGES
-- Site copy is a single JSONB document; training packages are a public
-- catalog so admin edits (including images) flow straight into bookings.
-- ============================================================================

create table if not exists training_packages (
  id text primary key,
  coach_id text not null default 'akash'
    check (coach_id in ('akash', 'saketh')),
  title text not null,
  tagline text not null default '',
  duration text not null default '',
  sessions text not null default '',
  format text not null default '',
  description text not null default '',
  features jsonb not null default '[]'::jsonb,
  badge text,
  popular boolean not null default false,
  image text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists training_packages_sort_idx on training_packages (sort_order);
create index if not exists training_packages_coach_sort_idx on training_packages (coach_id, sort_order);

insert into training_packages
  (id, title, tagline, duration, sessions, format, description, features, badge, popular, sort_order)
values
  (
    'foundation',
    'Foundation',
    'Build the base.',
    '4 weeks',
    '2 sessions / week',
    '1:1 · online or in person',
    'A four-week reset for anyone starting again or returning after a break. We fix technique, set a realistic weekly rhythm, and build the strength habit before adding intensity.',
    '["Movement, posture and lifestyle audit","Two coached sessions every week","Progressive strength plan for your equipment","Nutrition targets matched to training load","Weekly check-in and plan adjustment"]'::jsonb,
    null, false, 0
  ),
  (
    'performance',
    'Performance',
    'Get measurably stronger.',
    '8 weeks',
    '3 sessions / week',
    '1:1 · online or in person',
    'Eight weeks of periodised training and chef-built nutrition for visible recomposition. Built for people who can commit three sessions a week and want the numbers to move.',
    '["Everything in Foundation","Three coached sessions every week","Periodised strength and conditioning","Macro plan built around real Indian meals","Bi-weekly body composition review","Travel and eating-out strategies"]'::jsonb,
    'Most popular', true, 1
  ),
  (
    'elite',
    'Elite 1:1',
    'Leave nothing to chance.',
    '12 weeks',
    '4 sessions / week',
    '1:1 · private',
    'The full twelve-week transformation: private training, a bespoke nutrition protocol, recovery management, and direct access between sessions. Limited to a small number of clients.',
    '["Everything in Performance","Four private sessions every week","Custom nutrition and recovery protocol","Direct WhatsApp access to Saketh","Travel, event and festival programming","Priority scheduling for the full quarter"]'::jsonb,
    'Application only', false, 2
  )
on conflict (id) do nothing;

create table if not exists site_content (
  key text primary key,
  content jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

insert into site_content (key, content)
values ('site', '{}'::jsonb)
on conflict (key) do nothing;

alter table training_packages enable row level security;
alter table site_content      enable row level security;

drop policy if exists "training_packages_read"  on training_packages;
drop policy if exists "training_packages_write" on training_packages;
create policy "training_packages_read" on training_packages for select using (true);
create policy "training_packages_write" on training_packages for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "site_content_read"  on site_content;
drop policy if exists "site_content_write" on site_content;
create policy "site_content_read" on site_content for select using (true);
create policy "site_content_write" on site_content for all
  using (public.is_admin()) with check (public.is_admin());

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'training_packages'
     )
  then
    execute 'alter publication supabase_realtime add table public.training_packages';
  end if;

  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'site_content'
     )
  then
    execute 'alter publication supabase_realtime add table public.site_content';
  end if;
end;
$$;
