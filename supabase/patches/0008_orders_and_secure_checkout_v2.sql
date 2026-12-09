-- Forward-only repair for the original 0008 checkout migration.
-- Safe to run after a partial/failed attempt of 0008; do not overwrite 0008.

create extension if not exists pgcrypto;

do $$ begin
  create type public.order_status as enum ('pending_review','confirmed','processing','ready_for_dispatch','dispatched','delivered','cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_status as enum ('not_started','pending','paid','failed','refunded');
exception when duplicate_object then null; end $$;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_id uuid not null references auth.users(id) on delete restrict,
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  delivery_address text not null,
  delivery_city text not null,
  delivery_state text not null,
  delivery_postal_code text,
  delivery_notes text,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  subtotal numeric(12,2) not null check (subtotal >= 0),
  delivery_fee numeric(12,2) check (delivery_fee is null or delivery_fee >= 0),
  total numeric(12,2) check (total is null or total >= 0),
  status public.order_status not null default 'pending_review',
  payment_status public.payment_status not null default 'not_started',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Complete a partially-created orders table without replacing existing data.
alter table public.orders add column if not exists order_number text;
alter table public.orders add column if not exists customer_id uuid references auth.users(id) on delete restrict;
alter table public.orders add column if not exists customer_name text;
alter table public.orders add column if not exists customer_email text;
alter table public.orders add column if not exists customer_phone text;
alter table public.orders add column if not exists delivery_address text;
alter table public.orders add column if not exists delivery_city text;
alter table public.orders add column if not exists delivery_state text;
alter table public.orders add column if not exists delivery_postal_code text;
alter table public.orders add column if not exists delivery_notes text;
alter table public.orders add column if not exists currency text default 'NGN';
alter table public.orders add column if not exists subtotal numeric(12,2) default 0;
alter table public.orders add column if not exists delivery_fee numeric(12,2);
alter table public.orders add column if not exists total numeric(12,2);
alter table public.orders add column if not exists status public.order_status not null default 'pending_review';
alter table public.orders add column if not exists payment_status public.payment_status not null default 'not_started';
alter table public.orders add column if not exists created_at timestamptz not null default now();
alter table public.orders add column if not exists updated_at timestamptz not null default now();

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  product_slug text not null,
  quantity integer not null check (quantity between 1 and 99),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  line_total numeric(12,2) not null check (line_total >= 0),
  created_at timestamptz not null default now()
);

alter table public.order_items add column if not exists order_id uuid references public.orders(id) on delete cascade;
alter table public.order_items add column if not exists product_id uuid references public.products(id) on delete set null;
alter table public.order_items add column if not exists product_name text;
alter table public.order_items add column if not exists product_slug text;
alter table public.order_items add column if not exists quantity integer default 1;
alter table public.order_items add column if not exists unit_price numeric(12,2) default 0;
alter table public.order_items add column if not exists line_total numeric(12,2) default 0;
alter table public.order_items add column if not exists created_at timestamptz not null default now();

create index if not exists orders_customer_created_idx on public.orders(customer_id, created_at desc);
create index if not exists orders_status_created_idx on public.orders(status, created_at desc);
create index if not exists order_items_order_idx on public.order_items(order_id);

alter table public.orders enable row level security;
alter table public.order_items enable row level security;

grant select on public.orders, public.order_items to authenticated;
grant update on public.orders to authenticated;

drop policy if exists "Customers read own orders" on public.orders;
create policy "Customers read own orders" on public.orders
  for select to authenticated using (customer_id = (select auth.uid()));

drop policy if exists "Staff read all orders" on public.orders;
create policy "Staff read all orders" on public.orders
  for select to authenticated using (public.current_user_role() in ('staff','admin'));

drop policy if exists "Staff update orders" on public.orders;
create policy "Staff update orders" on public.orders
  for update to authenticated using (public.current_user_role() in ('staff','admin'))
  with check (public.current_user_role() in ('staff','admin'));

drop policy if exists "Customers read own order items" on public.order_items;
create policy "Customers read own order items" on public.order_items
  for select to authenticated using (
    exists (select 1 from public.orders o where o.id = order_id and o.customer_id = (select auth.uid()))
  );

drop policy if exists "Staff read all order items" on public.order_items;
create policy "Staff read all order items" on public.order_items
  for select to authenticated using (public.current_user_role() in ('staff','admin'));

-- Keep the v2 checkout compatible with automatic delivery pricing in migration 0011.
create table if not exists public.delivery_rates (
  id uuid primary key default gen_random_uuid(),
  state text not null check (length(trim(state)) between 2 and 100),
  city text,
  fee numeric(12,2) not null check (fee >= 0),
  currency text not null default 'NGN' check (currency = 'NGN'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists delivery_rates_location_unique
  on public.delivery_rates (lower(state), coalesce(lower(city), ''));

create or replace function public.create_customer_order(
  p_items jsonb,
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text,
  p_delivery_address text,
  p_delivery_city text,
  p_delivery_state text,
  p_delivery_postal_code text default null,
  p_delivery_notes text default null
) returns table(order_id uuid, order_number text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer_id uuid := auth.uid();
  v_order_id uuid := gen_random_uuid();
  v_order_number text := 'CC-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  v_item jsonb;
  v_product_id uuid;
  v_quantity integer;
  v_product record;
  v_currency text;
  v_subtotal numeric(12,2) := 0;
  v_delivery_fee numeric(12,2);
begin
  if v_customer_id is null then
    raise exception 'Please sign in before placing an order';
  end if;
  if p_items is null or jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 50 then
    raise exception 'Your cart is empty or contains too many items';
  end if;
  if length(trim(coalesce(p_customer_name, ''))) not between 2 and 120
    or length(trim(coalesce(p_customer_email, ''))) not between 5 and 254
    or length(trim(coalesce(p_customer_phone, ''))) not between 7 and 30
    or length(trim(coalesce(p_delivery_address, ''))) not between 8 and 500
    or length(trim(coalesce(p_delivery_city, ''))) not between 2 and 100
    or length(trim(coalesce(p_delivery_state, ''))) not between 2 and 100 then
    raise exception 'Please provide complete and valid contact and delivery details';
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    if jsonb_typeof(v_item) <> 'object' or not (v_item ? 'productId') or not (v_item ? 'quantity') then
      raise exception 'Invalid cart item';
    end if;
    begin
      v_product_id := (v_item->>'productId')::uuid;
      v_quantity := (v_item->>'quantity')::integer;
    exception when others then
      raise exception 'Invalid cart item';
    end;
    if v_quantity < 1 or v_quantity > 99 then
      raise exception 'Invalid product quantity';
    end if;
    if (select count(*) from jsonb_array_elements(p_items) as item(value)
        where item.value->>'productId' = v_product_id::text) > 1 then
      raise exception 'Duplicate products in cart';
    end if;

    select p.id, p.name, p.slug, p.price, p.currency
      into v_product
      from public.products p
      where p.id = v_product_id and p.status = 'active' and p.price is not null
      for share;
    if not found then
      raise exception 'A product in your cart is no longer available at a confirmed price. Please review your cart.';
    end if;

    if v_currency is null then
      v_currency := v_product.currency;
    elsif v_currency <> v_product.currency then
      raise exception 'Your cart contains different currencies. Please place separate orders.';
    end if;
    v_subtotal := v_subtotal + (v_product.price * v_quantity);
  end loop;

  if v_currency <> 'NGN' then
    raise exception 'Online checkout is currently available for NGN orders only';
  end if;

  select r.fee into v_delivery_fee
  from public.delivery_rates r
  where r.is_active = true
    and lower(trim(r.state)) = lower(trim(p_delivery_state))
    and (r.city is null or lower(trim(r.city)) = lower(trim(p_delivery_city)))
  order by (r.city is not null) desc
  limit 1;

  if v_delivery_fee is null then
    raise exception 'Delivery is not yet available for the selected location. Please contact CCTV Care before placing this order.';
  end if;
  if v_subtotal + v_delivery_fee <= 0 then
    raise exception 'The order total must be greater than zero.';
  end if;

  insert into public.orders (
    id, order_number, customer_id, customer_name, customer_email, customer_phone,
    delivery_address, delivery_city, delivery_state, delivery_postal_code,
    delivery_notes, currency, subtotal, delivery_fee, total, status, payment_status
  ) values (
    v_order_id, v_order_number, v_customer_id, trim(p_customer_name), lower(trim(p_customer_email)),
    trim(p_customer_phone), trim(p_delivery_address), trim(p_delivery_city), trim(p_delivery_state),
    nullif(trim(coalesce(p_delivery_postal_code, '')), ''),
    nullif(trim(coalesce(p_delivery_notes, '')), ''), v_currency, v_subtotal,
    v_delivery_fee, v_subtotal + v_delivery_fee, 'confirmed', 'not_started'
  );

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_product_id := (v_item->>'productId')::uuid;
    v_quantity := (v_item->>'quantity')::integer;
    select p.id, p.name, p.slug, p.price into v_product
      from public.products p where p.id = v_product_id and p.status = 'active' and p.price is not null
      for share;
    insert into public.order_items(order_id, product_id, product_name, product_slug, quantity, unit_price, line_total)
    values (v_order_id, v_product.id, v_product.name, v_product.slug, v_quantity, v_product.price, v_product.price * v_quantity);
  end loop;

  return query select v_order_id, v_order_number;
end;
$$;

revoke all on function public.create_customer_order(jsonb,text,text,text,text,text,text,text,text) from public, anon;
grant execute on function public.create_customer_order(jsonb,text,text,text,text,text,text,text,text) to authenticated;
