# Production release and acceptance checklist

This repository is production-oriented, but a green build is not proof that a live Supabase project, payment merchant account, email sender or courier account is configured. Complete this checklist against the real deployment before accepting customer payments.

## 1. Hosting and secrets

Configure the following in the production hosting environment. Never commit real values or expose server secrets with a `NEXT_PUBLIC_` prefix.

Required:
- `NEXT_PUBLIC_SITE_URL`: the final HTTPS website origin, with no trailing slash.
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`: server-only.
- `PAYMENT_CREDENTIALS_ENCRYPTION_KEY`: stable 32-byte key generated with `openssl rand -hex 32`; server-only and required before saving gateway credentials in Admin. Back it up securely; losing or changing it makes stored credentials undecryptable.

At least one payment provider:
- Configure Paystack, Flutterwave and Monnify credentials in **Admin → Platform settings → Payment gateway management**. Secrets are encrypted at rest and decrypted only on the server. Legacy environment variables remain supported as fallback during migration.

Optional:
- `RESEND_API_KEY` and `EMAIL_FROM` for transactional email. Verify the sender/domain with Resend first.
- `DEFAULT_PAYMENT_PROVIDER=paystack` (or another configured provider).

Use provider sandbox credentials and sandbox endpoints for acceptance testing. Change to live credentials only after test transactions and webhook verification pass. Monnify defaults to its sandbox endpoint; explicitly set the live endpoint when approved for production.

## 2. Supabase database and authentication

1. Create a dedicated production Supabase project and enable database backups appropriate to the business.
2. Apply every SQL file in `supabase/migrations/` in ascending filename order, through `0020_encrypted_payment_gateway_credentials.sql`.
3. If the original `0008_orders_and_secure_checkout.sql` fails on a fresh database, stop. Follow the repair instructions in [Supabase setup](../supabase/README.md); never apply both 0008 variants.
4. Review the SQL Editor output for every migration. Do not treat a successful Next.js build as proof that SQL ran.
5. In Supabase Auth, set the production Site URL and allowed redirect URLs to the final HTTPS domain and required auth callback paths.
6. Turn **Confirm email** OFF only if immediate password-only registration is the intended business policy. Keep password reset enabled, use strong password rules, and configure Supabase Auth rate limits/CAPTCHA or bot protection appropriate to public signup.
7. Register the business owner account, verify its profile row, then promote only that account to `admin` using the owner-only SQL instructions in [Supabase setup](../supabase/README.md).
8. Confirm anon/authenticated roles cannot read payment attempts, email logs, shipping webhook payloads or inventory reservations. Confirm the service-role key is never present in client bundles or browser requests.

## 3. Business configuration before opening checkout

- Add verified products, descriptions, images, prices, currency, active variants and real available stock. The catalogue intentionally does not invent product data.
- Configure actual delivery fees in **Admin → Delivery rates** for the states/cities the business can serve. No sample delivery rates are seeded. Checkout must remain unavailable for unconfigured locations.
- Use **Admin → Platform settings** to configure the verified business name, tagline, phone, WhatsApp, email, address, support hours, brand colours, homepage hero copy, storefront price visibility, customer registration, SEO metadata and the default checkout gateway. Gateway selection is limited to enabled providers with complete credentials. Use each gateway's Test connection action before enabling it. Product catalogue, orders, enquiries and delivery rates are managed in their dedicated admin sections. Confirm delivery coverage, return/refund policy, warranty wording and privacy/terms pages before public launch.
- Configure a real email sender if order emails are required. Without Resend credentials, orders and payments still work but email notifications are not sent.
- Courier booking is not active. Staff must enter verified carrier and tracking details manually. GIG Logistics was intentionally left unintegrated; do not advertise automatic courier booking.

## 4. Payment provider setup

Register the exact webhook endpoints on each enabled merchant account:

- `POST https://YOUR-DOMAIN/api/webhooks/paystack`
- `POST https://YOUR-DOMAIN/api/webhooks/flutterwave`
- `POST https://YOUR-DOMAIN/api/webhooks/monnify`

Use only the providers whose credentials and merchant profiles are approved. Ensure callback URLs use the exact production domain:
- `https://YOUR-DOMAIN/payments/paystack/callback`
- `https://YOUR-DOMAIN/payments/flutterwave/callback`
- `https://YOUR-DOMAIN/payments/monnify/callback`

The server independently verifies provider transactions and checks reference, amount and currency before marking an order paid. Never manually mark an order paid in the database or admin interface. Reconcile provider settlement reports against the order ledger routinely.

## 5. Required acceptance tests

Run these with sandbox accounts and disposable test products before switching live:

### Account and access
- Register, sign in, sign out, reset password and sign in again.
- Confirm a new customer cannot open admin pages or modify their role/approval state.
- Confirm one owner-admin can manage products, enquiries, delivery rates and fulfilment.

### Catalogue and stock
- Publish a real test product and verify public search/category/detail pages.
- Confirm draft/archived products cannot be purchased.
- Confirm the public catalogue never exposes stock counts.
- Test checkout at exact available stock, one unit over stock, and simultaneous checkouts competing for the last unit.
- Verify a successful order reserves stock once; verified payment consumes the reservation; failed payment and cancellation release it once.

### Payments and race conditions
- Complete one successful sandbox payment for each enabled provider.
- Replay the same webhook and callback; confirm the order remains paid once and no duplicate payment attempt or stock movement occurs.
- Test wrong amount, wrong currency, unknown reference, invalid webhook signature and provider verification outage; none may mark an order paid.
- Test provider-declared failed/expired payment; confirm the attempt becomes failed and reserved stock is released.
- Start payment while an administrator attempts to cancel the unpaid order; confirm exactly one operation wins and a cancelled order cannot be charged through the app.
- Simulate a gateway timeout after request submission. Confirm the attempt stays pending for reconciliation and the customer is not encouraged to create a second charge.
- Confirm Flutterwave status recovery uses a real numeric transaction ID; do not infer one from a reference.
- Verify refunds and chargebacks operationally in the provider dashboard. Automated refund processing is not implemented.

### Delivery and emails
- Confirm an active city-specific delivery rate overrides the state-wide rate.
- Confirm no matching delivery rate blocks checkout and no manual per-order approval is needed.
- Confirm customer order history and admin orders show the same payment and fulfilment state.
- Add a manual carrier/waybill/tracking URL and verify customer tracking display.
- Verify order-created, payment-received, dispatched and delivered emails, including retry behaviour after a temporary Resend failure.

### Production smoke test
- Check HTTPS, security response headers, mobile navigation, cart restoration after refresh, checkout totals, account pages, admin pages, sitemap and robots.txt.
- Confirm the production domain is canonical and all Supabase redirect URLs and provider callbacks use it.
- Place one low-value live transaction only after sandbox acceptance, then refund/reconcile it using the provider's official process.

## 6. Operations and incident handling

- Enable and schedule the Supabase Cron job described in [Supabase setup](../supabase/README.md) to expire abandoned unpaid orders after 30 minutes. Review pending gateway transactions daily; a gateway timeout can leave a payment pending until provider verification/reconciliation is possible.
- Review failed email notifications in Admin → Orders and retry after correcting sender configuration.
- Reconcile paid orders against provider dashboards and settlement statements.
- Back up the database and test restoration before material schema changes.
- Keep an owner-controlled record of deployment secrets and rotate compromised keys immediately.
- Monitor hosting logs, Supabase database/auth logs, provider webhook delivery logs and Resend delivery logs.
- Do not delete order, payment or reservation records to fix operational issues. Preserve an audit trail and correct the state through the supported workflow.

## 7. Known scope boundaries

- Automatic courier quotes, booking and tracking webhooks are not connected. The database and adapter contract are foundations only.
- Refund initiation, chargeback automation, recurring billing and customer self-service refunds are not implemented.
- Abandoned unpaid orders are only expired automatically after the operator enables pg_cron and schedules the documented cleanup job. Until that job is configured, staff must cancel abandoned orders manually.
- SQL migrations and live third-party integrations must be validated in the target accounts. GitHub CI checks TypeScript, lint and the production build; it does not execute Supabase migrations or transact with payment/email providers.
