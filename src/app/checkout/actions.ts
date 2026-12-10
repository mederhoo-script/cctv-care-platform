"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { sendOrderEmail } from "@/lib/notifications/order-email";
import { availablePaymentProviders } from "@/lib/payments/providers";

const checkoutSchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  customerEmail: z.string().trim().email().max(254),
  customerPhone: z.string().trim().min(7).max(30),
  deliveryAddress: z.string().trim().min(8).max(500),
  deliveryCity: z.string().trim().min(2).max(100),
  deliveryState: z.string().trim().min(2).max(100),
  deliveryPostalCode: z.string().trim().max(20).optional(),
  deliveryNotes: z.string().trim().max(1000).optional(),
  items: z.string().min(2).max(20000),
});

export type CheckoutState = { error?: string };

export async function placeOrder(_previous: CheckoutState, formData: FormData): Promise<CheckoutState> {
  const parsed = checkoutSchema.safeParse({
    customerName: formData.get("customerName"),
    customerEmail: formData.get("customerEmail"),
    customerPhone: formData.get("customerPhone"),
    deliveryAddress: formData.get("deliveryAddress"),
    deliveryCity: formData.get("deliveryCity"),
    deliveryState: formData.get("deliveryState"),
    deliveryPostalCode: formData.get("deliveryPostalCode"),
    deliveryNotes: formData.get("deliveryNotes"),
    items: formData.get("items"),
  });
  if (!parsed.success) return { error: "Please complete all required fields with valid details." };

  let items: unknown;
  try { items = JSON.parse(parsed.data.items); } catch { return { error: "Your cart data could not be read. Please return to your cart." }; }
  if (!Array.isArray(items) || items.length < 1 || items.length > 50) return { error: "Your cart is empty or contains too many items." };

  const safeItems = [];
  for (const item of items) {
    if (!item || typeof item !== "object" || !("productId" in item) || !("quantity" in item)
      || typeof item.productId !== "string" || !/^[0-9a-f-]{36}$/i.test(item.productId)
      || typeof item.quantity !== "number" || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) {
      return { error: "Your cart contains an invalid item. Please review it and try again." };
    }
    safeItems.push({ productId: item.productId, quantity: item.quantity });
  }

  const { db } = await requireUser();
  if (!(await availablePaymentProviders()).length) {
    return { error: "Online payment is temporarily unavailable. Please contact CCTV Care before placing an order." };
  }
  const { data, error } = await db.rpc("create_customer_order", {
    p_items: safeItems,
    p_customer_name: parsed.data.customerName,
    p_customer_email: parsed.data.customerEmail,
    p_customer_phone: parsed.data.customerPhone,
    p_delivery_address: parsed.data.deliveryAddress,
    p_delivery_city: parsed.data.deliveryCity,
    p_delivery_state: parsed.data.deliveryState,
    p_delivery_postal_code: parsed.data.deliveryPostalCode || null,
    p_delivery_notes: parsed.data.deliveryNotes || null,
  });

  if (error || !data?.[0]?.order_id || !data?.[0]?.order_number) {
    return { error: error?.message.includes("Insufficient stock")
      ? "One or more products no longer have enough stock. Please update your cart and try again."
      : error?.message.includes("Inventory changed")
        ? "Stock changed while you were checking out. Please review your cart and try again."
        : error?.message.includes("different currencies")
          ? "Your cart contains different currencies. Please place separate orders."
          : error?.message.includes("Delivery is not yet available")
        ? "We do not have an automatic delivery rate for this location yet. Please choose another delivery location or contact CCTV Care."
        : error?.message.includes("available for NGN")
          ? "Online checkout currently supports Nigerian naira orders only."
          : "We could not place your order. Please review your cart and try again." };
  }

  try { await sendOrderEmail(data[0].order_id, "order_confirmed"); } catch { /* Email delivery must not block order checkout. */ }
  redirect(`/checkout/complete?order=${encodeURIComponent(data[0].order_number)}`);
}
