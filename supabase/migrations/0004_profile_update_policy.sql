-- Avoid querying profiles from its own UPDATE RLS policy.
-- The prevent_self_role_change trigger remains the authoritative role guard.
drop policy if exists "Users update own profile safely" on public.profiles;
create policy "Users update own profile fields" on public.profiles
for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));
