# Phase 1 — Foundation
Includes the Next.js App Router project, strict TypeScript, Tailwind design foundation, responsive shell, public company/service pages, Supabase browser/server clients, registration/login/logout/password-reset request screens, initial schema and RLS migration, category seeds and setup guide.

## Setup
1. Use Node.js 20.9+.
2. Run npm install.
3. Copy .env.example to .env.local and configure Supabase URL and anon key.
4. Apply supabase/migrations/0001_foundation.sql to a fresh Supabase project.
5. Set Supabase Auth Site URL and allowed redirect URLs to the app URL.
6. Run npm run typecheck, npm run lint and npm run build.

## Acceptance checklist (requires testing against a real Supabase project)
- [ ] Register and confirm an email.
- [ ] Sign in, sign out and request password reset.
- [ ] New profiles are retail by default.
- [ ] A user cannot change their own role or trade approval.
- [ ] Protected account data is unavailable to anonymous visitors.
- [ ] Staff/admin write access is limited by database policies.
- [ ] Migration applies cleanly to a fresh Supabase project.
- [ ] Review mobile, tablet and desktop layouts.

The full admin dashboard, product management, live catalogue, cart, checkout, payment integrations, order tracking, trade approval workflow, enquiry storage/email, blog and launch hardening are later phases. This is not yet a production checkout or full commerce launch.
