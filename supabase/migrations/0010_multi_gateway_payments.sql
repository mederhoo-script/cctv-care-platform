-- Enable three Nigerian payment gateways and prevent parallel active attempts per order.
alter table public.payment_attempts
  drop constraint if exists payment_attempts_provider_check;
alter table public.payment_attempts
  add constraint payment_attempts_provider_check
  check (provider in ('paystack','flutterwave','monnify'));

create unique index if not exists payment_attempts_one_active_per_order
  on public.payment_attempts(order_id)
  where status in ('created','pending');

create or replace function public.finalize_payment_attempt(
  p_provider text,
  p_provider_reference text,
  p_provider_transaction_id text,
  p_amount numeric,
  p_currency text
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
  where provider = p_provider
    and provider_reference = p_provider_reference
  for update;

  if not found or v_attempt.status = 'succeeded' then
    return false;
  end if;

  if v_attempt.status not in ('created','pending') then
    return false;
  end if;

  select * into v_order
  from public.orders
  where id = v_attempt.order_id
  for update;

  if not found or v_order.payment_status = 'paid'
    or v_order.delivery_fee is null
    or v_order.total is null
    or v_order.status <> 'confirmed'
    or v_attempt.amount <> v_order.total
    or p_amount <> v_order.total
    or upper(p_currency) <> v_order.currency
    or v_attempt.currency <> v_order.currency then
    return false;
  end if;

  update public.payment_attempts
  set status = 'succeeded',
      provider_transaction_id = nullif(p_provider_transaction_id, ''),
      verified_at = now(),
      updated_at = now()
  where id = v_attempt.id;

  update public.orders
  set payment_status = 'paid',
      updated_at = now()
  where id = v_order.id
    and payment_status <> 'paid';

  return found;
end;
$$;

revoke all on function public.finalize_payment_attempt(text,text,text,numeric,text)
  from public, anon, authenticated;
grant execute on function public.finalize_payment_attempt(text,text,text,numeric,text)
  to service_role;

comment on function public.finalize_payment_attempt(text,text,text,numeric,text) is
  'Server-only atomic payment finalization. Called only after the provider transaction is independently verified.';
