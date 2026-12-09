-- Provider-neutral shipment records. Carrier-specific credentials and API calls
-- remain server-side and are added only after a carrier is selected.
create table if not exists public.shipping_shipments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  provider text not null default 'manual' check (provider ~ '^[a-z0-9_-]{2,40}$'),
  provider_shipment_id text,
  provider_quote_id text,
  waybill_number text,
  status text not null default 'pending' check (status in ('pending','quoted','booked','picked_up','in_transit','out_for_delivery','delivered','failed','cancelled','returned','exception')),
  quoted_amount numeric(12,2) check (quoted_amount is null or quoted_amount >= 0),
  booked_amount numeric(12,2) check (booked_amount is null or booked_amount >= 0),
  currency text not null default 'NGN' check (currency = 'NGN'),
  tracking_url text check (tracking_url is null or tracking_url ~ '^https?://'),
  estimated_delivery_at timestamptz,
  booked_at timestamptz,
  delivered_at timestamptz,
  provider_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists shipping_shipments_status_updated_idx on public.shipping_shipments(status, updated_at desc);
create index if not exists shipping_shipments_waybill_idx on public.shipping_shipments(waybill_number) where waybill_number is not null;
alter table public.shipping_shipments enable row level security;
grant select, insert, update on public.shipping_shipments to authenticated;
drop policy if exists "Customers read own shipment" on public.shipping_shipments;
create policy "Customers read own shipment" on public.shipping_shipments for select to authenticated using (
  exists (select 1 from public.orders o where o.id = order_id and o.customer_id = (select auth.uid()))
);
drop policy if exists "Staff read all shipments" on public.shipping_shipments;
create policy "Staff read all shipments" on public.shipping_shipments for select to authenticated using (public.current_user_role() in ('staff','admin'));
drop policy if exists "Staff manage shipments" on public.shipping_shipments;
create policy "Staff manage shipments" on public.shipping_shipments for all to authenticated using (public.current_user_role() in ('staff','admin')) with check (public.current_user_role() in ('staff','admin'));
create table if not exists public.shipping_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider ~ '^[a-z0-9_-]{2,40}$'),
  provider_event_id text not null,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  processed_at timestamptz,
  processing_error text,
  received_at timestamptz not null default now(),
  unique(provider, provider_event_id)
);
alter table public.shipping_webhook_events enable row level security;
revoke all on public.shipping_webhook_events from anon, authenticated;
revoke all on public.shipping_shipments from anon;
