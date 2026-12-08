# CCTV Care Platform

A phase-structured Next.js + Supabase platform for CCTV Care, a Nigerian surveillance technology and distribution business.

## Project status
- Phase 1 foundation implemented; automated checks are being verified.
- Real Supabase migration and authentication acceptance tests are still required.
- Product catalogue, admin product management and commerce are subsequent phases.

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
