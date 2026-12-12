-- Daily member check-ins: run after member-dashboard-migration.sql.
-- Re-runnable; no existing data is removed. One check-in per member per IST day.
begin;
create table if not exists public.member_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.coaching_members(user_id) on delete cascade,
  checkin_on date not null,
  mood text not null check (mood in ('motivated', 'steady', 'unmotivated')),
  note text check (note is null or char_length(note) <= 280),
  quote text not null check (char_length(quote) between 8 and 240),
  quote_source text not null default 'curated' check (quote_source in ('curated', 'ai')),
  created_at timestamptz not null default now(),
  unique (user_id, checkin_on)
);
create index if not exists member_checkins_history on public.member_checkins(user_id, checkin_on desc);
alter table public.member_checkins enable row level security;
-- Owners and coaching admins can read. Check-ins are only written by the
-- authenticated server route, which validates mood, note and the IST date.
drop policy if exists member_checkins_read on public.member_checkins;
create policy member_checkins_read on public.member_checkins for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
revoke all on public.member_checkins from anon, authenticated;
grant select on public.member_checkins to authenticated;
grant all on public.member_checkins to service_role;
commit;
