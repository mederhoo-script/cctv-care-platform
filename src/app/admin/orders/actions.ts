"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendOrderEmail } from "@/lib/notifications/order-email";

const statuses = ["confirmed","processing","ready_for_dispatch","dispatched","delivered","cancelled"] as const;
const nextOrderStatuses: Record<string, string[]> = {
  confirmed: ["processing", "ready_for_dispatch", "dispatched", "delivered"],
  processing: ["ready_for_dispatch", "dispatched", "delivered"],
  ready_for_dispatch: ["dispatched", "delivered"],
  dispatched: ["delivered"],
};
const emailEvents = ["order_confirmed","payment_received","order_dispatched","order_delivered"] as const;

export async function updateOrderStatus(formData: FormData): Promise<void> {
  const id = String(formData.get("orderId") || "");
  const status = String(formData.get("status") || "");
  if (!/^[0-9a-f-]{36}$/i.test(id) || !statuses.includes(status as typeof statuses[number])) return;
  const { db } = await requireAdmin();
  if (status === "cancelled") {
    const admin = createAdminClient();
    const { data: cancelled, error } = await admin.rpc("cancel_unpaid_order", { p_order_id: id });
    if (error || !cancelled) return;
    revalidatePath("/admin/orders");
    revalidatePath("/account/orders");
    return;
  }
  const { data: order } = await db.from("orders").select("payment_status,status").eq("id", id).maybeSingle();
  if (!order || order.payment_status !== "paid" || !nextOrderStatuses[order.status]?.includes(status)) return;
  const now = new Date().toISOString();
  const timestamps = status === "dispatched" ? { dispatched_at: now } : status === "delivered" ? { delivered_at: now } : {};
  const { error: updateError } = await db.from("orders").update({ status, ...timestamps, updated_at: now }).eq("id", id);
  if (updateError) return;
  if (status === "dispatched") {
    try { await sendOrderEmail(id, "order_dispatched"); } catch { /* Fulfilment status must remain saved if email delivery fails. */ }
  }
  if (status === "delivered") {
    try { await sendOrderEmail(id, "order_delivered"); } catch { /* Fulfilment status must remain saved if email delivery fails. */ }
  }
  revalidatePath("/admin/orders");
  revalidatePath("/account/orders");
}

export async function retryOrderEmail(formData: FormData): Promise<void> {
  const orderId = String(formData.get("orderId") || "");
  const event = String(formData.get("event") || "");
  if (!/^[0-9a-f-]{36}$/i.test(orderId) || !emailEvents.includes(event as typeof emailEvents[number])) return;

  await requireAdmin();
  const admin = createAdminClient();
  const { data: notification } = await admin.from("order_email_notifications")
    .select("id,status").eq("order_id", orderId).eq("event", event).maybeSingle();
  if (!notification || notification.status !== "failed") return;

  await sendOrderEmail(orderId, event as typeof emailEvents[number]);
  revalidatePath("/admin/orders");
}

export async function updateOrderTracking(formData: FormData): Promise<void> {
  const id = String(formData.get("orderId") || "");
  const carrier = String(formData.get("carrier") || "").trim();
  const trackingNumber = String(formData.get("trackingNumber") || "").trim();
  const trackingUrl = String(formData.get("trackingUrl") || "").trim();
  const notes = String(formData.get("fulfillmentNotes") || "").trim();
  const shipmentStatus = String(formData.get("shipmentStatus") || "pending");
  const estimatedDeliveryRaw = String(formData.get("estimatedDeliveryAt") || "").trim();
  const shipmentStatuses = ["pending","booked","picked_up","in_transit","out_for_delivery","delivered","exception","failed","cancelled","returned"];
  if (!/^[0-9a-f-]{36}$/i.test(id) || carrier.length > 100 || trackingNumber.length > 120 || notes.length > 1000 || !shipmentStatuses.includes(shipmentStatus)) return;
  let estimatedDeliveryAt: string | null = null;
  if (estimatedDeliveryRaw) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(estimatedDeliveryRaw)) return;
    const parsedDate = new Date(`${estimatedDeliveryRaw}T12:00:00.000Z`);
    if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== estimatedDeliveryRaw) return;
    estimatedDeliveryAt = parsedDate.toISOString();
  }
  if (trackingUrl) {
    try {
      const url = new URL(trackingUrl);
      if (url.protocol !== "https:" && url.protocol !== "http:") return;
    } catch { return; }
  }
  const { db } = await requireAdmin();
  const { data: order } = await db.from("orders").select("payment_status,status").eq("id", id).maybeSingle();
  if (!order || order.payment_status !== "paid") return;
  const now = new Date().toISOString();
  const { data: previousShipment } = await db.from("shipping_shipments")
    .select("status,booked_at,delivered_at").eq("order_id", id).maybeSingle();
  if (previousShipment?.status === "delivered" && shipmentStatus !== "delivered") return;
  const { error: orderError } = await db.from("orders").update({
    shipping_carrier: carrier || null,
    tracking_number: trackingNumber || null,
    tracking_url: trackingUrl || null,
    fulfillment_notes: notes || null,
    updated_at: now,
  }).eq("id", id);
  if (orderError) return;
  const { error: shipmentError } = await db.from("shipping_shipments").upsert({
    order_id: id,
    provider: "manual",
    waybill_number: trackingNumber || null,
    tracking_url: trackingUrl || null,
    status: shipmentStatus,
    estimated_delivery_at: estimatedDeliveryAt,
    booked_at: ["booked","picked_up","in_transit","out_for_delivery","delivered"].includes(shipmentStatus)
      ? previousShipment?.booked_at || now
      : null,
    delivered_at: shipmentStatus === "delivered"
      ? previousShipment?.delivered_at || now
      : null,
    provider_metadata: { carrier_name: carrier || null, staff_note: notes || null },
    updated_at: now,
  }, { onConflict: "order_id" });
  if (shipmentError) {
    console.error("Could not sync manual shipment record:", shipmentError.message);
    revalidatePath("/admin/orders");
    return;
  }

  const dispatchStages = ["picked_up", "in_transit", "out_for_delivery"];
  const reachedDispatch = dispatchStages.includes(shipmentStatus);
  const reachedDelivery = shipmentStatus === "delivered";
  const shouldNotifyDispatch = reachedDispatch && !dispatchStages.includes(previousShipment?.status || "") && order.status !== "dispatched" && order.status !== "delivered";
  const shouldNotifyDelivery = reachedDelivery && previousShipment?.status !== "delivered" && order.status !== "delivered";
  if (reachedDelivery) {
    await db.from("orders").update({
      status: "delivered",
      dispatched_at: now,
      delivered_at: previousShipment?.delivered_at || now,
      updated_at: now,
    }).eq("id", id);
  } else if (reachedDispatch) {
    await db.from("orders").update({
      status: "dispatched",
      dispatched_at: now,
      updated_at: now,
    }).eq("id", id);
  }
  if (shouldNotifyDispatch) {
    try { await sendOrderEmail(id, "order_dispatched"); } catch { /* Shipment update must remain saved if email delivery fails. */ }
  }
  if (shouldNotifyDelivery) {
    try { await sendOrderEmail(id, "order_delivered"); } catch { /* Shipment update must remain saved if email delivery fails. */ }
  }
  revalidatePath("/admin/orders");
  revalidatePath("/account/orders");
}
