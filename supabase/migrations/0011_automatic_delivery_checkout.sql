-- Configurable delivery zones. A customer can only complete checkout when a matching rate exists.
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

alter table public.delivery_rates enable row level security;
revoke all on public.delivery_rates from anon, authenticated;
grant select, insert, update, delete on public.delivery_rates to authenticated;

create policy "Staff manage delivery rates" on public.delivery_rates
  for all to authenticated
  using (public.current_user_role() in ('staff','admin'))
  with check (public.current_user_role() in ('staff','admin'));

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
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 50 then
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
    if not (v_item ? 'productId') or not (v_item ? 'quantity') then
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
    if exists (
      select 1 from jsonb_array_elements(p_items) as x(value)
      where x.value->>'productId' = v_product_id::text
      group by x.value->>'productId' having count(*) > 1
    ) then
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
    select p.id, p.name, p.slug, p.price
      into v_product
      from public.products p
      where p.id = v_product_id and p.status = 'active' and p.price is not null
      for share;
    insert into public.order_items(order_id, product_id, product_name, product_slug, quantity, unit_price, line_total)
    values (v_order_id, v_product.id, v_product.name, v_product.slug, v_quantity, v_product.price, v_product.price * v_quantity);
  end loop;

  return query select v_order_id, v_order_number;
end;
$$;

revoke all on function public.create_customer_order(jsonb,text,text,text,text,text,text,text,text) from public, anon;
grant execute on function public.create_customer_order(jsonb,text,text,text,text,text,text,text,text) to authenticated;
