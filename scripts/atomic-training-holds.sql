-- Apply after the coach migration. Existing rows remain on the legacy path.
begin;
alter table public.training_bookings add column if not exists reserved_until timestamptz;

-- Keep the hold owner off the public calendar. The expiry also binds the
-- reservation to a specific incarnation of a slot after a manual reopen.
create table if not exists public.training_hold_owners (
  slot_id text primary key references public.training_slots(id) on delete cascade,
  booking_id text unique not null references public.training_bookings(id) on delete cascade
);
alter table public.training_hold_owners enable row level security;
revoke all on public.training_hold_owners from anon, authenticated;
grant all on public.training_hold_owners to service_role;

create or replace function public.sync_training_reservation() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  target text;
begin
  if tg_op = 'INSERT' then
    if new.reserved_until is null or new.status <> 'pending_payment' then return new; end if;
    update public.training_slots set status='held', hold_expires_at=new.reserved_until
      where coach_id=new.coach_id and slot_date=new.session_date and slot_time=new.session_time
        and status='open' and new.reserved_until > now()
      returning id into target;
    if not found then raise exception 'slot unavailable' using errcode='P0001'; end if;
    insert into public.training_hold_owners(slot_id,booking_id) values(target,new.id)
      on conflict (slot_id) do update set booking_id=excluded.booking_id;
  elsif old.reserved_until is not null and old.status='pending_payment'
    and new.status in ('confirmed','cancelled') then
    select id into target from public.training_slots
      where coach_id=old.coach_id and slot_date=old.session_date and slot_time=old.session_time
        and status='held' and hold_expires_at=old.reserved_until for update;
    if target is not null and exists(select 1 from public.training_hold_owners
      where slot_id=target and booking_id=old.id) then
      update public.training_slots set hold_expires_at=null,
        status=case when new.status='confirmed' then 'booked' else 'open' end where id=target;
    elsif new.status='confirmed' then
      raise exception 'reservation changed' using errcode='P0001';
    end if;
    delete from public.training_hold_owners where booking_id=old.id;
  end if;
  return new;
end $$;
revoke all on function public.sync_training_reservation() from public;
drop trigger if exists sync_training_reservation on public.training_bookings;
create trigger sync_training_reservation after insert or update of status
on public.training_bookings for each row execute function public.sync_training_reservation();
commit;
