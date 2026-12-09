/**
 * Server-side contract for courier integrations.
 * Implementations must keep API credentials server-side and verify webhook
 * signatures before changing shipment state.
 */
export type ShippingAddress = { name: string; phone: string; addressLine: string; city: string; state: string; postalCode?: string | null };
export type ParcelDetails = { description: string; weightKg: number; lengthCm?: number | null; widthCm?: number | null; heightCm?: number | null; declaredValue?: number | null };
export type ShippingQuoteInput = { orderId: string; pickup: ShippingAddress; delivery: ShippingAddress; parcel: ParcelDetails };
export type ShippingQuote = { provider: string; quoteId: string; amount: number; currency: "NGN"; expiresAt?: string | null; estimatedDeliveryAt?: string | null };
export type ShippingBookingInput = ShippingQuoteInput & { quote: ShippingQuote };
export type ShippingBooking = { provider: string; providerShipmentId: string; waybillNumber: string; trackingUrl?: string | null; status: "booked" | "picked_up" | "in_transit" | "delivered" | "exception" };
export type ShippingTracking = { provider: string; providerShipmentId: string; waybillNumber?: string | null; trackingUrl?: string | null; status: "booked" | "picked_up" | "in_transit" | "out_for_delivery" | "delivered" | "failed" | "cancelled" | "returned" | "exception"; estimatedDeliveryAt?: string | null; deliveredAt?: string | null };
export interface ShippingProvider {
  readonly id: string;
  quote(input: ShippingQuoteInput): Promise<ShippingQuote>;
  book(input: ShippingBookingInput): Promise<ShippingBooking>;
  track(providerShipmentId: string): Promise<ShippingTracking>;
}
