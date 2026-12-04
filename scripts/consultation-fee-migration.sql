-- New bookings explicitly write 500 on the server; this default aligns manual inserts.
-- Existing ₹199 bookings and their original refund status are intentionally preserved.
alter table public.training_bookings alter column deposit_amount set default 500;
