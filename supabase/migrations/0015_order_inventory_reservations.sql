-- Reserve inventory atomically for each confirmed order.
-- Stock is reserved at checkout, consumed on verified payment, and released
-- when payment fails or staff cancel the order.

create table if not exists public.order_inventory_reservations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  order_item_id uuid not null references public.order_items(id) on delete cascade,
  product_variant_id uuid not null references public.product_variants(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  status text not null default 'reserved' check (status in ('reserved','released','consumed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(order_item_id, product_variant_id)
);

create index if not exists order_inventory_reservations_order_status_idx
  on public.order_inventory_reservations(order_id, status);

alter table public.order_inventory_reservations enable row level security;
revoke all on public.order_inventory_reservations from anon, authenticated;

create or replace function public.reserve_order_inventory(p_order_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_item record;
  v_variant record;
  v_remaining integer;
  v_take integer;
  v_available bigint;
begin
  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found or v_order.status <> 'confirmed' or v_order.payment_status = 'paid' then
    return false;
  end if;

  if exists (
    select 1 from public.order_inventory_reservations r
    where r.order_id = p_order_id and r.status = 'reserved'
  ) then
    return true;
  end if;

  -- Lock product and stock rows in a stable order to reduce deadlocks.
  perform p.id
  from public.products p
  join public.order_items oi on oi.product_id = p.id
  where oi.order_id = p_order_id
  order by p.id
  for share of p;

  perform pv.id
  from public.product_variants pv
  join public.order_items oi on oi.product_id = pv.product_id
  where oi.order_id = p_order_id and pv.is_active = true
  order by pv.product_id, pv.id
  for update of pv;

  for v_item in
    select oi.id, oi.product_id, oi.product_name, oi.quantity, p.status as product_status
    from public.order_items oi
    left join public.products p on p.id = oi.product_id
    where oi.order_id = p_order_id
    order by oi.product_id, oi.id
  loop
    if v_item.product_id is null or v_item.product_status <> 'active' then
      raise exception 'A product in this order is no longer available.';
    end if;

    select coalesce(sum(pv.stock_quantity), 0)
    into v_available
    from public.product_variants pv
    where pv.product_id = v_item.product_id and pv.is_active = true;

    if v_available < v_item.quantity then
      raise exception 'Insufficient stock for %: requested %, available %.',
        v_item.product_name, v_item.quantity, v_available;
    end if;

    v_remaining := v_item.quantity;
    for v_variant in
      select pv.id, pv.stock_quantity
      from public.product_variants pv
      where pv.product_id = v_item.product_id
        and pv.is_active = true
        and pv.stock_quantity > 0
      order by pv.id
      for update
    loop
      exit when v_remaining = 0;
      v_take := least(v_remaining, v_variant.stock_quantity);

      update public.product_variants
      set stock_quantity = stock_quantity - v_take
      where id = v_variant.id and stock_quantity >= v_take;

      if not found then
        raise exception 'Inventory changed while placing this order. Please try again.';
      end if;

      insert into public.order_inventory_reservations (
        order_id, order_item_id, product_variant_id, quantity, status
      ) values (
        p_order_id, v_item.id, v_variant.id, v_take, 'reserved'
      )
      on conflict (order_item_id, product_variant_id)
      do update set quantity = excluded.quantity, status = 'reserved', updated_at = now();

      v_remaining := v_remaining - v_take;
    end loop;

    if v_remaining > 0 then
      raise exception 'Inventory changed while placing this order. Please try again.';
    end if;
  end loop;

  return true;
end;
$$;

revoke all on function public.reserve_order_inventory(uuid) from public, anon, authenticated;
grant execute on function public.reserve_order_inventory(uuid) to service_role;

create or replace function public.reserve_inventory_for_new_order_item()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.reserve_order_inventory(new.order_id) then
    raise exception 'Inventory could not be reserved for this order.';
  end if;
  return new;
end;
$$;

revoke all on function public.reserve_inventory_for_new_order_item() from public, anon, authenticated;

drop trigger if exists reserve_inventory_after_order_items on public.order_items;
create constraint trigger reserve_inventory_after_order_items
after insert on public.order_items
deferrable initially deferred
for each row execute function public.reserve_inventory_for_new_order_item();

create or replace function public.sync_order_inventory_reservations()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reservation record;
begin
  if new.payment_status = 'paid' and old.payment_status is distinct from new.payment_status then
    update public.order_inventory_reservations
    set status = 'consumed', updated_at = now()
    where order_id = new.id and status = 'reserved';
  elsif (
    (new.payment_status = 'failed' and old.payment_status is distinct from new.payment_status)
    or (new.status = 'cancelled' and old.status is distinct from new.status)
  ) then
    for v_reservation in
      select id, product_variant_id, quantity
      from public.order_inventory_reservations
      where order_id = new.id and status = 'reserved'
      order by product_variant_id, id
      for update
    loop
      update public.product_variants
      set stock_quantity = stock_quantity + v_reservation.quantity
      where id = v_reservation.product_variant_id;

      update public.order_inventory_reservations
      set status = 'released', updated_at = now()
      where id = v_reservation.id and status = 'reserved';
    end loop;
  end if;

  return new;
end;
$$;

revoke all on function public.sync_order_inventory_reservations() from public, anon, authenticated;

drop trigger if exists sync_order_inventory_reservations on public.orders;
create trigger sync_order_inventory_reservations
after update of payment_status, status on public.orders
for each row execute function public.sync_order_inventory_reservations();

comment on table public.order_inventory_reservations is
  'Private stock reservations. Stock is reserved at order creation, consumed on verified payment, and released on payment failure or cancellation.';
