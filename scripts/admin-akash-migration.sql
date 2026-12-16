-- Grant Akash admin access.
-- Run in the Supabase SQL editor after the base schema. Re-runnable.
--
-- The app's AUTHORIZED_ADMIN_EMAILS list can bootstrap an `admins` row on first
-- sign-in, but the RLS policy below must also allow that email. Akash signs in
-- with Google using this address, then his row is created automatically.

begin;

drop policy if exists "admins_create" on public.admins;
create policy "admins_create" on public.admins for insert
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

commit;
