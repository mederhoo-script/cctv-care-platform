# CCTV Care Platform

A phase-structured Next.js + Supabase platform for CCTV Care, a Nigerian surveillance technology and distribution business.

## Current delivery status

- [x] Repository initialized.
- [ ] Phase 1 — Foundation (in progress).
- [ ] Phases 2–8 — Not started.

The implementation follows `CCTV Care: Next.js + Supabase Build Specification`. Work is delivered one phase at a time and stops at that phase's acceptance checklist.

## Stack

- Next.js App Router + strict TypeScript
- Tailwind CSS
- Supabase Postgres, Auth, Storage and Row Level Security
- Zod validation
- Paystack and Flutterwave are planned behind a shared gateway abstraction in Phase 3.

## Local setup

1. Use Node.js 20.9+.
2. Install dependencies with `npm install`.
3. Copy `.env.example` to `.env.local` and fill in the Supabase project URL and anon key.
4. Apply the SQL migrations in `supabase/migrations` to a fresh Supabase project.
5. Run `npm run dev`.

See `docs/PHASE-1-FOUNDATION.md` for the exact setup and acceptance checklist.

## Important

Demo catalogue entries are explicitly labelled as demo data. Business address, operating hours, prices, certifications, payment keys and real stock are not invented. Add them through the admin-editable settings in later phases.
