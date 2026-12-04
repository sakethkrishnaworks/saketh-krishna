-- ============================================================================
-- Content CMS + training packages
-- Run once in the Supabase SQL editor. Safe to re-run.
-- ============================================================================

create table if not exists training_packages (
  id text primary key,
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

grant select on table public.training_packages to anon, authenticated;
grant select, insert, update, delete on table public.training_packages to authenticated;
grant all on table public.training_packages to service_role;

grant select on table public.site_content to anon, authenticated;
grant select, insert, update, delete on table public.site_content to authenticated;
grant all on table public.site_content to service_role;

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

notify pgrst, 'reload schema';
