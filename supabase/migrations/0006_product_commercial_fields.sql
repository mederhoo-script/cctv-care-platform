-- Commercial fields used by the public catalogue and future checkout.
alter table public.products
  add column if not exists price numeric(12,2),
  add column if not exists compare_at_price numeric(12,2),
  add column if not exists currency text not null default 'NGN',
  add column if not exists image_path text,
  add column if not exists is_featured boolean not null default false;

alter table public.products
  drop constraint if exists products_price_nonnegative,
  add constraint products_price_nonnegative check (price is null or price >= 0),
  drop constraint if exists products_compare_price_nonnegative,
  add constraint products_compare_price_nonnegative check (
    compare_at_price is null or compare_at_price >= 0
  ),
  drop constraint if exists products_compare_price_above_price,
  add constraint products_compare_price_above_price check (
    price is null or compare_at_price is null or compare_at_price >= price
  ),
  drop constraint if exists products_currency_code,
  add constraint products_currency_code check (currency ~ '^[A-Z]{3}$');

create index if not exists products_public_catalogue_idx
  on public.products (is_featured desc, created_at desc)
  where status = 'active';
