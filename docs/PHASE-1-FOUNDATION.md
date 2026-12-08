# Phase 1 — Foundation

Includes the Next.js App Router project, strict TypeScript, Tailwind design foundation, responsive shell, public company/service pages, Supabase browser/server clients, registration/login/logout/password-reset request screens, account profile editing, initial schema and RLS migrations, category seeds and setup guide.

## Setup
1. Use Node.js 20.9+.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` and configure Supabase URL and anon key.
4. Apply every SQL file in `supabase/migrations` in filename order to a fresh Supabase project.
5. Set Supabase Auth Site URL and allowed redirect URLs to the app URL.
6. Run `npm run typecheck`, `npm run lint` and `npm run build`.

## Acceptance checklist (requires testing against a real Supabase project)
- [ ] Register and confirm an email.
- [ ] Sign in, sign out and request password reset.
- [ ] New profiles are retail by default.
- [ ] A user can update their own contact and business profile fields.
- [ ] A user cannot change their own role or trade approval.
- [ ] Protected account data is unavailable to anonymous visitors.
- [ ] Staff/admin write access is limited by database policies.
- [ ] Migrations apply cleanly to a fresh Supabase project.
- [ ] CI passes typecheck, lint and production build.
- [ ] Review mobile, tablet and desktop layouts.

The full admin dashboard, product management, live catalogue, cart, checkout, payment integrations, order tracking, trade approval workflow, enquiry storage/email, blog and launch hardening are later phases. This is not yet a production checkout or full commerce launch.
