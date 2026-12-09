-- Fulfilment tracking details are added after customer payment; they are never required for checkout.
alter table public.orders
  add column if not exists shipping_carrier text,
  add column if not exists tracking_number text,
  add column if not exists tracking_url text,
  add column if not exists fulfillment_notes text,
  add column if not exists dispatched_at timestamptz,
  add column if not exists delivered_at timestamptz;

alter table public.orders
  add constraint orders_tracking_url_http_check
  check (tracking_url is null or tracking_url ~ '^https?://')
  not valid;

alter table public.orders validate constraint orders_tracking_url_http_check;

create index if not exists orders_tracking_number_idx
  on public.orders(tracking_number)
  where tracking_number is not null;
