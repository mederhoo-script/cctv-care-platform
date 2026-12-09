# Supabase setup and first administrator

## Apply database migrations

In a fresh Supabase project, open **SQL Editor** and run every file in `migrations/` in ascending filename order:

1. `0001_foundation.sql`
2. `0002_protect_account_roles.sql`
3. `0003_public_role_helper.sql`
4. `0004_profile_update_policy.sql`
5. `0005_contact_requests.sql`
6. `0006_product_commercial_fields.sql`
7. `0007_protect_inventory_quantities.sql`
8. `0008_orders_and_secure_checkout.sql`
9. `0009_payment_ledger.sql`

Do not skip migrations or run them out of order.

## Create the first administrator

1. Configure the app with the Supabase project URL and anon/publishable key.
2. Register your own account through the app and confirm the email if email confirmation is enabled.
3. In Supabase **SQL Editor**, first verify that the email resolves to exactly one profile:

```sql
select u.email, p.id, p.role, p.approval_status
from auth.users u
join public.profiles p on p.id = u.id
where lower(u.email) = lower('YOUR-ADMIN-EMAIL');
```

4. Confirm the result is the account you control. Then replace the email below and run this one-time promotion:

```sql
update public.profiles p
set role = 'admin',
    approval_status = 'not_required',
    updated_at = now()
from auth.users u
where u.id = p.id
  and lower(u.email) = lower('YOUR-ADMIN-EMAIL');
```

5. Verify the result:

```sql
select u.email, p.role, p.approval_status
from auth.users u
join public.profiles p on p.id = u.id
where lower(u.email) = lower('YOUR-ADMIN-EMAIL');
```

Run this only for an account you own. Do not make the app's public registration flow grant admin or staff roles. The role-protection trigger blocks users from changing their own role through the application; provisioning from the trusted Supabase SQL Editor is an intentional owner-only operation.

## Environment variables

Set these in local development and the hosting provider:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or the project's publishable key)

Add the local and deployed callback URLs to Supabase Authentication → URL Configuration → Redirect URLs (for example, `http://localhost:3000/auth/callback` and `https://YOUR-DOMAIN/auth/callback`). Password recovery uses this callback before opening `/reset-password`.

The `0009_payment_ledger.sql` migration creates a private payment-attempt ledger. Payment attempts have no browser grants or public policies; payment initiation and provider callback verification must be implemented server-side after the gateway is selected.

The contact form stores enquiries in `public.contact_requests`; public visitors can submit but cannot read submissions. Staff and administrators can read and update requests.

The Supabase service-role key is not needed by the current browser/server-client foundation. Never put it in a `NEXT_PUBLIC_*` variable or expose it to client-side code.
