create table if not exists public.contact_requests (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 2 and 120),
  email text not null check (char_length(email) <= 254),
  phone text not null default '' check (char_length(phone) <= 40),
  service text not null default 'General enquiry' check (char_length(service) <= 100),
  message text not null check (char_length(message) between 10 and 5000),
  status text not null default 'new' check (status in ('new','in_progress','resolved','spam')),
  created_at timestamptz not null default now()
);

alter table public.contact_requests enable row level security;

drop policy if exists "Public can submit contact requests" on public.contact_requests;
create policy "Public can submit contact requests"
on public.contact_requests for insert to anon, authenticated
with check (status = 'new');

drop policy if exists "Staff can read contact requests" on public.contact_requests;
create policy "Staff can read contact requests"
on public.contact_requests for select to authenticated
using (public.current_user_role() in ('staff','admin'));

drop policy if exists "Staff can update contact requests" on public.contact_requests;
create policy "Staff can update contact requests"
on public.contact_requests for update to authenticated
using (public.current_user_role() in ('staff','admin'))
with check (public.current_user_role() in ('staff','admin'));

revoke all on public.contact_requests from public;
grant insert on public.contact_requests to anon, authenticated;
grant select, update on public.contact_requests to authenticated;
