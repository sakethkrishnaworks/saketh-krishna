-- Member dashboard: run after supabase-schema.sql. Re-runnable; no existing data is removed.
begin;
create table if not exists public.coaching_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  consultation_id text not null unique references public.training_bookings(id),
  display_name text not null,
  email text not null,
  program_title text not null,
  starts_on date not null,
  status text not null default 'active' check (status in ('active', 'paused')),
  enrolled_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create table if not exists public.member_weights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.coaching_members(user_id) on delete cascade,
  logged_on date not null,
  weight_kg numeric(5,2) not null check (weight_kg between 20 and 500),
  updated_at timestamptz not null default now(),
  unique (user_id, logged_on)
);
create table if not exists public.member_photos (
  id uuid primary key,
  user_id uuid not null references public.coaching_members(user_id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  object_path text not null unique,
  consent_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (user_id, month)
);
create index if not exists member_weights_history on public.member_weights(user_id, logged_on desc);
create index if not exists member_photos_history on public.member_photos(user_id, month desc);
alter table public.coaching_members enable row level security;
alter table public.member_weights enable row level security;
alter table public.member_photos enable row level security;
-- Owners and coaching admins can read. All mutations go through verified server routes.
-- No authenticated/anonymous client can activate membership or bypass date/consent validation.
drop policy if exists coaching_members_read on public.coaching_members;
create policy coaching_members_read on public.coaching_members for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists member_weights_read on public.member_weights;
create policy member_weights_read on public.member_weights for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists member_photos_read on public.member_photos;
create policy member_photos_read on public.member_photos for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
revoke all on public.coaching_members, public.member_weights, public.member_photos from anon, authenticated;
grant select on public.coaching_members, public.member_weights, public.member_photos to authenticated;
grant all on public.coaching_members, public.member_weights, public.member_photos to service_role;
-- Files have no public URLs and no direct browser storage policies. The authenticated
-- /api/member/photos/:id route authorizes every read and delete before accessing storage.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('member-progress', 'member-progress', false, 5242880, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg'];
commit;
