# Shipping-provider integration

## Current state
CCTV Care calculates delivery charges from configured delivery zones. Customers pay for products and delivery in one checkout. Staff can currently record a carrier, waybill and tracking URL after payment; the site does **not** yet book courier shipments automatically.

Migration `0014_shipping_provider_foundation.sql` adds a provider-neutral shipment record and private, idempotent webhook-event ledger. `src/lib/shipping/types.ts` defines the server-side quote, booking and tracking contract. No carrier is enabled by this foundation alone.

## Carrier options to evaluate
- **GIG Logistics** — its official e-commerce page advertises API integrations and automated transfer of shipping details, but public self-serve API endpoint documentation was not available in the official page reviewed. Ask GIGL for API onboarding, quote/booking/tracking docs, sandbox access and commercial terms: https://giglogistics.com/e-commerce/
- **iClose Logistics** — publishes a partner API describing live delivery fees at checkout, booking after payment and tracking by booking ID. Its docs say the integration is for stores/corporate accounts approved by iClose: https://iclose.com.ng/api/docs.php
- **7feastr** — publishes quote, shipment booking and tracking API docs, including sandbox and production keys and a prepaid-wallet booking flow. Treat it as a candidate pending company verification, coverage checks, operational references and written commercial terms: https://7feastr.com/docs/logistics

## Requirements before enabling a carrier
1. Confirm CCTV Care's pickup address and contact details.
2. Confirm serviceable states/cities and pricing for oversized CCTV equipment.
3. Obtain written API documentation, merchant credentials and sandbox access.
4. Confirm wallet funding, failed-booking refunds, cancellation, returns, insurance and claims.
5. Decide whether checkout uses live carrier quotes or the existing configured zone prices. Never silently substitute carrier costs for an amount already shown and paid by a customer.
6. Implement quote, book-after-payment, tracking and signed webhook handling. Make booking idempotent so webhook retries cannot create duplicate consignments.
7. Test duplicate webhooks, failed booking recovery, status mapping and refund/void handling before production.

## Security rules
- Carrier API keys stay in server-only environment variables.
- Never trust shipment prices, booking status or tracking state from browser input.
- Verify webhook signatures and deduplicate by provider event ID.
- Create shipments only after payment is verified.
- Preserve the amount the customer paid. If booking fails, keep the paid order and surface a fulfilment exception for staff; never ask the customer to pay again.
