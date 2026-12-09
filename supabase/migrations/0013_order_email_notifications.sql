create table if not exists public.order_email_notifications (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  event text not null check (event in ('order_confirmed','payment_received','order_dispatched','order_delivered')),
  status text not null default 'queued' check (status in ('queued','sent','failed','skipped')),
  provider_message_id text,
  error_message text,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique(order_id,event)
);

alter table public.order_email_notifications enable row level security;
revoke all on public.order_email_notifications from public, anon, authenticated;
grant all on public.order_email_notifications to service_role;
