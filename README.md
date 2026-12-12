# CCTV Care

CCTV Care is a customer-facing website and commerce platform for surveillance products, professional installation, security assessments, maintenance and support.

## Platform features

- Responsive company website with service pages, product catalogue and product details.
- Customer registration, secure sign-in, profile management and order history.
- Shopping cart and checkout with server-validated prices and delivery charges.
- Paystack payments, with optional Flutterwave and Monnify support.
- Payment verification and provider webhooks.
- Administrator workspace for products, categories, orders, enquiries, delivery rates and website settings.
- Product and storefront image management.
- Order fulfilment updates and customer shipment tracking.
- Optional transactional order email notifications.

## Technology

Next.js App Router, TypeScript, React, Supabase Postgres, Auth, Storage and Row Level Security.

## Deployment and handover

The application requires a configured Supabase project, the database migrations in `supabase/migrations/`, a production site URL, and valid server-side credentials. At least one payment gateway must be configured and verified before accepting live payments.

Use the following guides for the operational handover:

- [Production launch checklist](docs/PRODUCTION-READINESS.md)
- [Supabase configuration and administrator access](supabase/README.md)
- [Shipping and fulfilment integration](docs/SHIPPING-INTEGRATION.md)

Keep Supabase service-role credentials, payment secrets, the payment encryption key and email API credentials in the hosting provider's server-side environment variables. Never expose them in browser code.

## Local development

1. Install Node.js 20.9 or later.
2. Install dependencies with `npm install`.
3. Copy `.env.example` to `.env.local` and supply the required values.
4. Apply the database migrations in the documented order.
5. Start the local application with `npm run dev`.

Before handover, verify the production domain, business contact details, product catalogue, delivery coverage, payment credentials, provider webhooks, email sender and customer policies.
