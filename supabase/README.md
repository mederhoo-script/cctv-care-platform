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
   - If the original 0008 fails or was only partially applied, stop and apply the manual repair script at `patches/0008_orders_and_secure_checkout_v2.sql` in SQL Editor. Do not run both versions.
9. `0009_payment_ledger.sql`
10. `0010_multi_gateway_payments.sql`
11. `0011_automatic_delivery_checkout.sql`
12. `0012_order_fulfilment_tracking.sql`
13. `0013_order_email_notifications.sql`
14. `0014_shipping_provider_foundation.sql`
15. `0015_order_inventory_reservations.sql`
16. `0016_payment_order_race_safety.sql`
17. `0017_expire_abandoned_orders.sql`
18. `0018_admin_site_settings.sql`
19. `0019_seed_homepage_settings.sql`
20. `0020_encrypted_payment_gateway_credentials.sql`
21. `0021_storefront_visuals_and_promotions.sql`

Do not skip migrations or run them out of order. If migration 0008 fails, do not edit or repeatedly rerun it. Apply `patches/0008_orders_and_secure_checkout_v2.sql` manually after 0001–0007 and before 0009–0019. This patch is outside the migrations folder to avoid a duplicate migration version. If 0008 succeeds on a fresh database, do not run the patch.

## Disable email verification (password-only registration)

In the Supabase Dashboard, open **Authentication → Sign In / Providers → Email** and turn **Confirm email** OFF, then save. With this setting disabled, a successful email/password signup returns an active session and the app signs the customer in immediately. The application does not send confirmation emails during registration. Keep strong passwords, rate limits, CAPTCHA/spam protection and secure password-reset email enabled. This does not disable password-reset emails.

If Confirm email remains ON, Supabase will not issue a session at signup; the app displays a setup warning instead of pretending the user is signed in.

## Create the first administrator

1. Configure the app with the Supabase project URL and anon/publishable key.
2. Register your own account through the app. With Confirm email disabled, you can sign in immediately.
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

Configure these in local development and the hosting provider:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SITE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` — server-only; never expose it in client code or a `NEXT_PUBLIC_*` variable.

Configure the gateway credentials you want to enable:

- Paystack (default): `PAYSTACK_SECRET_KEY`, `PAYSTACK_WEBHOOK_SECRET`
- Flutterwave: `FLW_SECRET_KEY`, `FLW_SECRET_HASH`
- Monnify: `MONNIFY_API_KEY`, `MONNIFY_SECRET_KEY`, `MONNIFY_CONTRACT_CODE`, and `MONNIFY_BASE_URL`

Set `DEFAULT_PAYMENT_PROVIDER=paystack`. The checkout will show only gateways with the required credentials configured. Paystack remains the default when available; Flutterwave and Monnify are optional alternatives. Monnify defaults to its sandbox URL until you explicitly switch it to `https://api.monnify.com` with live credentials.

Add the local and deployed callback URLs to Supabase Authentication → URL Configuration → Redirect URLs (for example, `http://localhost:3000/auth/callback` and `https://YOUR-DOMAIN/auth/callback`).

## Payment callback URLs

Configure these webhook URLs in each provider dashboard after deploying the app:

- Paystack: `https://YOUR-DOMAIN/api/webhooks/paystack`
- Flutterwave: `https://YOUR-DOMAIN/api/webhooks/flutterwave`
- Monnify: `https://YOUR-DOMAIN/api/webhooks/monnify`

Paystack requires a webhook signing secret (or its legacy secret-key signature during migration). Flutterwave requires the configured webhook secret hash. Monnify sends its signature header in production; unsigned webhook calls are rejected. All three webhook handlers independently verify the transaction with the provider before finalizing an order.

## Transactional order emails

Optional email notifications use Resend. Set `RESEND_API_KEY` and `EMAIL_FROM` in the hosting environment, and verify the sender domain with Resend. The app sends order-created, payment-received, dispatched and delivered emails. If these variables are absent, checkout and payment continue normally without email. Notification events are logged privately and deduplicated per order/event. Email confirmation for account registration remains disabled separately in Supabase Auth settings.

## Inventory reservations\n\nMigration `0015_order_inventory_reservations.sql` reserves available stock atomically when a confirmed order is created. Concurrent checkouts cannot reserve the same units. Verified payment consumes the reservation; a failed payment or staff cancellation returns the reserved units to inventory. If a customer retries payment after a failed attempt, the server re-reserves stock first and blocks payment if the quantity is no longer available. Stock reservation records are private and are not readable from the browser. Unpaid abandoned orders retain their reservation until the order is cancelled; configure an operational review process for old unpaid orders. Migration `0016_payment_order_race_safety.sql` serializes payment creation, verified payment failure, and unpaid-order cancellation against the order row, preventing staff cancellation from racing with a new gateway initialization. Migration `0017_expire_abandoned_orders.sql` adds a safe expiry function that skips active payment attempts and releases stock through the cancellation trigger.\n\n## Payment gateway credentials

After applying migration `0020_encrypted_payment_gateway_credentials.sql`, add a stable 32-byte `PAYMENT_CREDENTIALS_ENCRYPTION_KEY` to the hosting environment before saving gateway credentials in Admin. Generate it with `openssl rand -hex 32`. Keep it server-only and back it up securely. Losing or changing this key makes saved credentials undecryptable.

Administrators can then open **Admin → Platform settings → Payment gateway management** to save Paystack, Flutterwave and Monnify credentials, select test/live mode, enable or disable gateways, test connections and choose the default gateway. Credentials are encrypted with AES-256-GCM before being stored in the private `payment_gateway_credentials` table. Browser roles have no access, and secret values are never sent back to the page. The existing environment variables remain supported as fallback for existing deployments.

## Admin configuration centre

After migrations `0018_admin_site_settings.sql`, `0019_seed_homepage_settings.sql` and `0021_storefront_visuals_and_promotions.sql`, administrators can use `/admin/settings` to manage business details, brand colours, homepage hero copy and images, storefront preferences, SEO metadata, seasonal promotional pop-ups and the default checkout gateway. Use `/admin/categories` to upload category photos. Product managers can upload square product images and set a current selling price plus an optional higher original price for sale display. The gateway selector only allows providers with valid server-side credentials. Products, orders, enquiries and delivery zones have dedicated admin pages. Payment/API credentials, Supabase keys and Resend secrets remain server-only environment variables and are never stored in the settings table. Delivery fees remain managed at `/admin/shipping`.

## Automatic delivery pricing
After migration `0011_automatic_delivery_checkout.sql`, open the admin account and use **Delivery rates** (`/admin/shipping`) to configure actual NGN delivery fees. Add either a state-wide rate (leave city blank) or a city-specific rate. A city-specific rate takes priority. Do not invent or use placeholder rates: a location without an active matching rate cannot complete checkout. Admins configure these rates once; they do not approve individual orders or manually quote each delivery.

### Automatic expiry of abandoned orders

After applying migration `0017_expire_abandoned_orders.sql`, enable the `pg_cron` extension in Supabase Database → Extensions. Then schedule a 15-minute cleanup job in SQL Editor:

```sql
select cron.schedule(
  'cctv-care-expire-abandoned-orders',
  '*/15 * * * *',
  'select public.expire_abandoned_orders(interval ''30 minutes'');'
);
```

The job cancels confirmed unpaid orders older than 30 minutes only when no payment attempt is active. The cancellation trigger releases reserved inventory. The function processes at most 500 orders per run and skips rows locked by another transaction. Check the job in the Supabase Cron dashboard after scheduling. Do not schedule duplicate jobs; use `cron.unschedule(jobid)` to remove an old job.

The `payment_attempts` and `shipping_webhook_events` tables have no browser grants or public policies. Shipment records are readable only by the order owner and staff; writes are reserved for trusted server-side integrations.

See [Shipping-provider integration](../docs/SHIPPING-INTEGRATION.md) for carrier selection and the integration contract.

The `payment_attempts` table has no browser grants or public policies. The service-role key is used only by server-side payment routes. The database finalization function is executable only by the Supabase `service_role`.

The contact form stores enquiries in `public.contact_requests`; public visitors can submit but cannot read submissions. Staff and administrators can read and update requests.
