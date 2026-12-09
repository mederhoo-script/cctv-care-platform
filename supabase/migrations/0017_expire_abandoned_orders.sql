-- Expire abandoned unpaid orders without cancelling an active gateway attempt.
-- Schedule this function with Supabase Cron after enabling the pg_cron extension.

create or replace function public.expire_abandoned_orders(
  p_minimum_age interval default interval '30 minutes'
) returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if p_minimum_age is null or p_minimum_age < interval '5 minutes' then
    raise exception 'The minimum order age must be at least five minutes.';
  end if;

  with candidates as (
    select o.id
    from public.orders o
    where o.status = 'confirmed'
      and o.payment_status in ('not_started','failed')
      and o.created_at < now() - p_minimum_age
      and not exists (
        select 1 from public.payment_attempts pa
        where pa.order_id = o.id and pa.status in ('created','pending')
      )
    order by o.created_at
    limit 500
    for update of o skip locked
  )
  update public.orders o
  set status = 'cancelled', updated_at = now()
  from candidates c
  where o.id = c.id;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.expire_abandoned_orders(interval) from public, anon, authenticated;
grant execute on function public.expire_abandoned_orders(interval) to service_role;

comment on function public.expire_abandoned_orders(interval) is
  'Cancels confirmed unpaid orders older than the supplied age when no payment attempt is active; cancellation releases reserved inventory.';
