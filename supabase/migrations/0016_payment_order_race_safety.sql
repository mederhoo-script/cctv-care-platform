-- Serialize payment creation, failure and unpaid-order cancellation against the order row.
-- This closes the race where staff could cancel an order while a gateway request
-- was being initialized, potentially charging a customer for a cancelled order.

create or replace function public.begin_order_payment(
  p_order_id uuid,
  p_provider text,
  p_provider_reference text
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
begin
  if p_provider not in ('paystack','flutterwave','monnify')
    or length(trim(coalesce(p_provider_reference,''))) not between 8 and 160 then
    raise exception 'Invalid payment request.';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found or v_order.status <> 'confirmed'
    or v_order.payment_status in ('paid','pending')
    or v_order.total is null or v_order.total <= 0
    or v_order.currency <> 'NGN' then
    return false;
  end if;

  if exists (
    select 1 from public.payment_attempts
    where order_id = p_order_id and status in ('created','pending')
  ) then
    return false;
  end if;

  if not public.reserve_order_inventory(p_order_id) then
    raise exception 'Inventory is no longer available for this order.';
  end if;

  insert into public.payment_attempts (
    order_id, provider, provider_reference, amount, currency, status
  ) values (
    p_order_id, p_provider, p_provider_reference, v_order.total, v_order.currency, 'created'
  );

  update public.orders
  set payment_status = 'pending', updated_at = now()
  where id = p_order_id;

  return true;
end;
$$;

create or replace function public.fail_payment_attempt(
  p_provider text,
  p_provider_reference text
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attempt public.payment_attempts%rowtype;
  v_order public.orders%rowtype;
begin
  select * into v_attempt
  from public.payment_attempts
  where provider = p_provider and provider_reference = p_provider_reference
  for update;

  if not found or v_attempt.status not in ('created','pending') then
    return false;
  end if;

  select * into v_order
  from public.orders
  where id = v_attempt.order_id
  for update;

  if not found or v_order.payment_status = 'paid' then
    return false;
  end if;

  update public.payment_attempts
  set status = 'failed', updated_at = now()
  where id = v_attempt.id and status in ('created','pending');

  if v_order.payment_status = 'pending' then
    update public.orders
    set payment_status = 'failed', updated_at = now()
    where id = v_order.id and payment_status = 'pending';
  end if;

  return true;
end;
$$;

create or replace function public.cancel_unpaid_order(p_order_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
begin
  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found or v_order.status <> 'confirmed'
    or v_order.payment_status in ('pending','paid') then
    return false;
  end if;

  if exists (
    select 1 from public.payment_attempts
    where order_id = p_order_id and status in ('created','pending')
  ) then
    return false;
  end if;

  update public.orders
  set status = 'cancelled', updated_at = now()
  where id = p_order_id;

  return true;
end;
$$;

revoke all on function public.begin_order_payment(uuid,text,text) from public, anon, authenticated;
revoke all on function public.fail_payment_attempt(text,text) from public, anon, authenticated;
revoke all on function public.cancel_unpaid_order(uuid) from public, anon, authenticated;
grant execute on function public.begin_order_payment(uuid,text,text) to service_role;
grant execute on function public.fail_payment_attempt(text,text) to service_role;
grant execute on function public.cancel_unpaid_order(uuid) to service_role;
