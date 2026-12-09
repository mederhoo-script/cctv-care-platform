# Phase 1 — Foundation and first catalogue features

Implemented:
- Next.js App Router, TypeScript, Tailwind design foundation and responsive public company/service pages.
- Supabase browser/server clients, registration, sign-in, sign-out and password recovery with a protected auth callback.
- Account profile editing with database protection against self-service role and trade-approval changes.
- Product categories, product pricing fields, storage bucket, active public catalogue and dynamic product detail pages.
- Inventory quantity access restricted to staff/admin; public visitors see availability messaging rather than exact counts.
- Admin-only product creation, product editing, validated product image uploads, publishing/unpublishing and archiving.
- Admin enquiry inbox with status tracking for new, in-progress, resolved and spam submissions.
- Contact enquiry form with server-side validation, honeypot field and private enquiry storage.
- Search-engine sitemap and crawler rules for private account routes.
- Persistent browser cart with quantity controls and live catalogue pricing display.
- Authenticated checkout that recalculates product prices in a secure database function and stores immutable order-item snapshots.
- Customer order history and admin order-status management with row-level security.
- Configurable state/city delivery zones; delivery fee and final total are calculated in the database during checkout.
- Automatic order confirmation and immediate payment checkout without manual admin approval or per-order delivery quotes.
- Admin fulfilment updates and customer-visible courier/tracking details after payment.
- Optional transactional emails for order creation, verified payment, dispatch and delivery (Resend configuration required).
- Paystack-default payment selection with optional Flutterwave and Monnify gateways, server-side verification, private payment attempts and provider webhook endpoints.

## Setup
1. Use Node.js 20.9+.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` and configure Supabase URL, anon/publishable key, site URL and server-only service-role key.
4. Apply every SQL file in `supabase/migrations` in filename order to a fresh Supabase project.
5. Configure the required gateway credentials and provider webhook URLs as documented in [the Supabase setup guide](../supabase/README.md).
6. Set Supabase Auth Site URL and allow the app's `/auth/callback` URL in Redirect URLs.
7. Register your owner account and promote it to admin using the trusted SQL procedure in [the Supabase setup guide](../supabase/README.md).
8. Run `npm run typecheck`, `npm run lint` and `npm run build`.

## Delivery-rate setup
After applying migration `0011_automatic_delivery_checkout.sql`, sign in as an administrator and open `/admin/shipping`. Add your actual delivery charges by state or city. A city-specific rate takes priority over the state-wide rate. No sample fees are seeded, so checkout intentionally stays unavailable for a location until a real rate is configured.

## Acceptance checklist (requires testing against a real Supabase project and provider sandbox)
- [ ] Register, confirm email and sign in.
- [ ] Request password reset and successfully set a new password.
- [ ] Sign out and confirm protected account/admin pages redirect correctly.
- [ ] New profiles are retail by default.
- [ ] A user can update their own contact and business profile fields.
- [ ] A user cannot change their own role or trade approval.
- [ ] Public visitors can read only active products and categories.
- [ ] Public visitors cannot read product variant stock quantities.
- [ ] Admin can create and edit products, upload a valid image, publish them and archive them.
- [ ] Admin can review contact enquiries and update their statuses.
- [ ] Product detail pages show only active products.
- [ ] Public visitors can submit contact enquiries but cannot read stored submissions.
- [ ] Staff/admin permissions are limited by database policies.
- [ ] All migrations apply cleanly to a fresh Supabase project.
- [ ] Customer checkout automatically applies the configured delivery rate and confirms the order without admin approval.
- [ ] Customers cannot pay when no active delivery rate exists for their selected location.
- [ ] Paystack, Flutterwave and Monnify sandbox payments verify exact amount, currency and provider reference.
- [ ] Repeated callbacks/webhooks do not mark the same order paid more than once.
- [ ] CI passes typecheck, lint and production build.
- [ ] Review mobile, tablet and desktop layouts.

Shipping automation, order notifications, trade approval workflow, blog and final launch hardening remain upcoming work. Live payment acceptance still requires the merchant accounts, credentials, dashboard webhook configuration and real sandbox/production acceptance tests. The current build is not yet a production commerce launch.
