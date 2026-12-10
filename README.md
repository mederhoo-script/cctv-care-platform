# CCTV Care Platform
 
A phase-structured Next.js + Supabase platform for CCTV Care, a Nigerian surveillance technology and distribution business.

## Project status
- Public marketing pages, account registration/sign-in, password recovery, contact enquiries and a Supabase-backed product catalogue are implemented.
- A protected admin control centre now centralizes business profile, storefront visibility/registration, SEO, payment configuration status, delivery-rate access and operational setup guidance. Admin product creation/editing, image uploads, publishing controls, customer orders and enquiry management are also implemented; database migrations and real Supabase acceptance tests still need to be run in the CCTV Care project.
- Persistent shopping cart, authenticated checkout, server-priced order creation, customer order history and admin order-status management are implemented. Inventory is now reserved atomically at order creation, consumed after verified payment and released after failed payment or cancellation. Payment start, payment failure and unpaid-order cancellation are serialized in the database to prevent conflicting state transitions.
- Paystack-default payment checkout is implemented with optional Flutterwave and Monnify alternatives. Provider credentials are server-only; order payment is finalized only after independent provider verification and exact amount/currency matching. Live acceptance still requires environment configuration, webhook setup and sandbox tests.
- Automatic delivery pricing by configured state/city zones and customer self-service payment checkout are implemented. Automatic courier booking APIs remain upcoming work; carrier and tracking details can already be added by staff and viewed by customers. A provider-neutral shipment schema and server-side adapter contract are now in place. Optional transactional order emails are implemented via Resend.

CI runs TypeScript checks, linting and a production build. Superseded runs on the same branch are automatically cancelled so the latest commit gets verified.

## Stack
Next.js App Router, TypeScript, Tailwind CSS, Supabase Postgres/Auth/Storage/RLS.

## Local setup
1. Install Node.js 20.9 or later.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Add your Supabase project URL, anon/publishable key and server-only service-role key.
5. Configure at least one payment provider's server credentials. Paystack is the default; Flutterwave and Monnify appear when configured.
6. Apply **every** SQL migration in `supabase/migrations/` in filename order.
7. Configure Supabase Auth Site URL and allowed redirect URLs for your local or deployed app URL.
8. Run `npm run dev`.

See [`docs/PRODUCTION-READINESS.md`](docs/PRODUCTION-READINESS.md) for the release checklist, [`docs/PHASE-1-FOUNDATION.md`](docs/PHASE-1-FOUNDATION.md) for the build plan, and [`supabase/README.md`](supabase/README.md) for database and administrator setup. Never expose the Supabase service-role key or payment secret keys in browser code. Demo inventory and unconfirmed business details must not be treated as real business data.
