# CCTV Care Platform

A phase-structured Next.js + Supabase platform for CCTV Care, a Nigerian surveillance technology and distribution business.

## Project status
- Public marketing pages, account registration/sign-in, password recovery, contact enquiries and a Supabase-backed product catalogue are implemented.
- Admin product creation/editing, image uploads, publishing controls and a protected customer enquiry inbox are implemented; database migrations and real Supabase acceptance tests still need to be run in the CCTV Care project.
- Persistent shopping cart, authenticated checkout, server-priced order creation, customer order history and admin order-status management are implemented. Admin delivery-fee confirmation and a private, provider-neutral payment-attempt ledger are implemented. Gateway checkout and webhook verification, shipping automation and order notifications remain upcoming work.

CI runs TypeScript checks, linting and a production build. Superseded runs on the same branch are automatically cancelled so the latest commit gets verified.

## Stack
Next.js App Router, TypeScript, Tailwind CSS, Supabase Postgres/Auth/Storage/RLS.

## Local setup
1. Install Node.js 20.9 or later.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Add your Supabase project URL and anon/publishable key to `.env.local`.
5. Apply **every** SQL migration in `supabase/migrations/` in filename order using the Supabase SQL Editor.
6. Configure Supabase Auth Site URL and allowed redirect URLs for your local or deployed app URL.
7. Run `npm run dev`.

See [`docs/PHASE-1-FOUNDATION.md`](docs/PHASE-1-FOUNDATION.md) for the setup and acceptance checklist. Never expose the Supabase service-role key in browser code. Demo inventory and unconfirmed business details must not be treated as real business data.
