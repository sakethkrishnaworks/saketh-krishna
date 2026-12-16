-- Separate Akash and Saketh consultation calendars.
-- Run in the Supabase SQL editor after the base schema and the meeting-link
-- migration. Re-runnable.
--
-- Existing rows are attributed to Akash: his compact slot ids (YYYY-MM-DD_HHMM)
-- and legacy bookings predate coach separation.

begin;

-- ---------------------------------------------------------------------------
-- Columns
-- ---------------------------------------------------------------------------

alter table public.training_slots    add column if not exists coach_id text;
alter table public.training_bookings add column if not exists coach_id text;
alter table public.training_packages add column if not exists coach_id text;

-- Saketh's rows use a `saketh_` slot-id prefix, and his bundled discovery call
-- uses the package id below. Everything else existed before the split.
update public.training_slots
   set coach_id = 'saketh'
 where id like 'saketh\_%';

update public.training_bookings
   set coach_id = 'saketh'
 where package_id = 'saketh-consultation';

update public.training_slots
   set coach_id = 'akash'
 where coach_id is null;

update public.training_bookings
   set coach_id = 'akash'
 where coach_id is null;

update public.training_packages
   set coach_id = 'akash'
 where coach_id is null;

alter table public.training_slots    alter column coach_id set default 'akash';
alter table public.training_bookings alter column coach_id set default 'akash';
alter table public.training_packages alter column coach_id set default 'akash';

alter table public.training_slots    alter column coach_id set not null;
alter table public.training_bookings alter column coach_id set not null;
alter table public.training_packages alter column coach_id set not null;

alter table public.training_slots
  drop constraint if exists training_slots_coach_id_check;
alter table public.training_slots
  add constraint training_slots_coach_id_check
  check (coach_id in ('akash', 'saketh'));

alter table public.training_bookings
  drop constraint if exists training_bookings_coach_id_check;
alter table public.training_bookings
  add constraint training_bookings_coach_id_check
  check (coach_id in ('akash', 'saketh'));

alter table public.training_packages
  drop constraint if exists training_packages_coach_id_check;
alter table public.training_packages
  add constraint training_packages_coach_id_check
  check (coach_id in ('akash', 'saketh'));

-- ---------------------------------------------------------------------------
-- One date/time can now exist once per coach. The old unique constraint was
-- (slot_date, slot_time); replace it with (coach_id, slot_date, slot_time).
-- ---------------------------------------------------------------------------

alter table public.training_slots
  drop constraint if exists training_slots_slot_date_slot_time_key;

do $$
declare
  constraint_name text;
begin
  for constraint_name in
    select c.conname
      from pg_constraint c
      join pg_class t on t.oid = c.conrelid
      join pg_namespace n on n.oid = t.relnamespace
     where n.nspname = 'public'
       and t.relname = 'training_slots'
       and c.contype = 'u'
       and (
         select array_agg(a.attname::text order by a.attname)
           from unnest(c.conkey) as key(attnum)
           join pg_attribute a
             on a.attrelid = t.oid
            and a.attnum = key.attnum
       ) = array['slot_date', 'slot_time']
  loop
    execute format(
      'alter table public.training_slots drop constraint %I',
      constraint_name
    );
  end loop;
end $$;

-- Add the coach-aware unique index only when the table does not already carry
-- an equivalent unique constraint/index (for example when the base schema was
-- created after this migration was introduced).
do $$
begin
  if not exists (
    select 1
      from pg_index i
      join pg_class t on t.oid = i.indrelid
      join pg_namespace n on n.oid = t.relnamespace
     where n.nspname = 'public'
       and t.relname = 'training_slots'
       and i.indisunique
       and (
         select array_agg(a.attname::text order by a.attname)
           from unnest(i.indkey) as key(attnum)
           join pg_attribute a
             on a.attrelid = t.oid
            and a.attnum = key.attnum
       ) = array['coach_id', 'slot_date', 'slot_time']
  ) then
    execute 'create unique index training_slots_coach_date_time_key
               on public.training_slots (coach_id, slot_date, slot_time)';
  end if;
end $$;

create index if not exists training_slots_coach_date_idx
  on public.training_slots (coach_id, slot_date);
create index if not exists training_bookings_coach_created_idx
  on public.training_bookings (coach_id, created_at desc);
create index if not exists training_packages_coach_sort_idx
  on public.training_packages (coach_id, sort_order);

comment on column public.training_slots.coach_id is
  'Which coach owns this availability slot: akash or saketh.';
comment on column public.training_bookings.coach_id is
  'Coach calendar the client booked; drives confirmation and meeting emails.';
comment on column public.training_packages.coach_id is
  'Coach whose calendar may book this programme (Akash training packages by default).';

commit;
