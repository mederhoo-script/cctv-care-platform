# CCTV Care Platform
A phase-structured Next.js + Supabase platform for CCTV Care, a Nigerian surveillance technology and distribution business.

## Status
- Repository initialized.
- Phase 1 foundation code committed; acceptance checks pending.
- Phases 2–8 not started.

## Stack
Next.js App Router, strict TypeScript, Tailwind CSS, Supabase Postgres/Auth/Storage/RLS.

## Local setup
1. Node.js 20.9+.
2. npm install
3. Copy .env.example to .env.local and configure Supabase URL and anon key.
4. Apply supabase/migrations/0001_foundation.sql.
5. npm run dev

See docs/PHASE-1-FOUNDATION.md. Demo inventory and unconfirmed business details are not presented as real.
