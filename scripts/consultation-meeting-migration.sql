-- Consultation meeting links + client email delivery.
-- Run in the Supabase SQL editor after the base schema. Re-runnable.
--
-- The app writes these columns through the service-role server routes only.
-- Clients read their own booking through /api/member, never directly from
-- training_bookings (that table stays admin-only under RLS).

begin;

alter table public.training_bookings add column if not exists client_email text;
alter table public.training_bookings add column if not exists meeting_link text;
alter table public.training_bookings add column if not exists meeting_sent_at timestamptz;

alter table public.training_bookings
  drop constraint if exists training_bookings_client_email_length;
alter table public.training_bookings
  add constraint training_bookings_client_email_length
  check (client_email is null or char_length(client_email) <= 254);

alter table public.training_bookings
  drop constraint if exists training_bookings_meeting_link_length;
alter table public.training_bookings
  add constraint training_bookings_meeting_link_length
  check (meeting_link is null or char_length(meeting_link) <= 500);

create index if not exists training_bookings_user_idx
  on public.training_bookings (user_id);
create index if not exists training_bookings_client_email_idx
  on public.training_bookings (lower(client_email));

comment on column public.training_bookings.client_email is
  'Email captured at checkout; used for the consultation confirmation and meeting link.';
comment on column public.training_bookings.meeting_link is
  'Zoom / Google Meet URL set by an admin; shown on the client dashboard and emailed.';
comment on column public.training_bookings.meeting_sent_at is
  'When the meeting link email was last accepted by the email provider.';

commit;
