-- Inventory quantities are operational data and should not be exposed to public visitors.
-- Product pages show a contact-for-availability message; only staff/admin can inspect variants.
drop policy if exists "Public read active variants" on public.product_variants;

revoke select on public.product_variants from anon, authenticated;
grant select, insert, update, delete on public.product_variants to authenticated;

-- The existing "Staff manage variants" RLS policy remains the gate for authenticated access.
