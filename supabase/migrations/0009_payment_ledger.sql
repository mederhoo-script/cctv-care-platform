-- Provider-neutral payment ledger. Gateway credentials and callbacks are added
-- only after the payment provider is selected.
do $$ begin
  create type public.payment_attempt_status as enum ('created','pending','succeeded','failed','cancelled','refunded');
exception when duplicate_object then null; end $$;

create table if not exists public.payment_attempts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  provider text not null check (provider in ('paystack','flutterwave')),
  provider_reference text not null unique,
  provider_transaction_id text,
  amount numeric(12,2) not null check (amount > 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  status public.payment_attempt_status not null default 'created',
  authorization_url text,
  gateway_response jsonb,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists payment_attempts_order_created_idx
  on public.payment_attempts(order_id, created_at desc);
create unique index if not exists payment_attempts_provider_transaction_unique
  on public.payment_attempts(provider, provider_transaction_id)
  where provider_transaction_id is not null;

alter table public.payment_attempts enable row level security;

-- Payment attempts are private server-side records. Do not grant browser access.
revoke all on public.payment_attempts from public, anon, authenticated;

comment on table public.payment_attempts is
  'Private server-managed payment attempts. Verify provider callbacks server-side before changing status.';
