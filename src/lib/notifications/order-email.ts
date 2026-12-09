import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

type OrderEmailEvent = "order_confirmed" | "payment_received" | "order_dispatched" | "order_delivered";

function escapeHtml(value: unknown) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]!);
}

function money(value: number, currency: string) {
  try { return new Intl.NumberFormat("en-NG", { style: "currency", currency, maximumFractionDigits: 2 }).format(value); }
  catch { return `${currency} ${value.toLocaleString("en-NG")}`; }
}

export async function sendOrderEmail(orderId: string, event: OrderEmailEvent) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) return { sent: false, reason: "email_not_configured" as const };

  const admin = createAdminClient();
  const { data: order } = await admin.from("orders")
    .select("id,order_number,customer_name,customer_email,currency,subtotal,delivery_fee,total,shipping_carrier,tracking_number,tracking_url,order_items(product_name,quantity,line_total)")
    .eq("id", orderId).maybeSingle();
  if (!order || !order.customer_email) return { sent: false, reason: "order_not_found" as const };

  const { data: log, error: insertError } = await admin.from("order_email_notifications")
    .insert({ order_id: orderId, event, status: "queued" })
    .select("id").single();
  if (insertError?.code === "23505") return { sent: false, reason: "already_sent_or_attempted" as const };
  if (insertError || !log) return { sent: false, reason: "notification_log_error" as const };

  const subjects: Record<OrderEmailEvent, string> = {
    order_confirmed: `CCTV Care order confirmed — ${order.order_number}`,
    payment_received: `Payment received — ${order.order_number}`,
    order_dispatched: `Your CCTV Care order is on its way — ${order.order_number}`,
    order_delivered: `Your CCTV Care order has been delivered — ${order.order_number}`,
  };
  const messages: Record<OrderEmailEvent, string> = {
    order_confirmed: "Your order has been created and confirmed. Complete payment using the secure checkout on your account.",
    payment_received: "We have verified your payment. Your order is now ready for fulfilment.",
    order_dispatched: "Your order has been dispatched. Your tracking details are included below when available.",
    order_delivered: "Your order has been marked as delivered. Thank you for shopping with CCTV Care.",
  };
  const itemRows = (order.order_items || []).map((item) =>
    `<tr><td style="padding:8px;border-bottom:1px solid #e5e7eb">${escapeHtml(item.product_name)} × ${Number(item.quantity)}</td><td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:right">${escapeHtml(money(Number(item.line_total), order.currency))}</td></tr>`
  ).join("");
  const tracking = event === "order_dispatched" || event === "order_delivered"
    ? `<p>Carrier: ${escapeHtml(order.shipping_carrier || "To be updated")}</p><p>Tracking number: ${escapeHtml(order.tracking_number || "To be updated")}</p>${order.tracking_url ? `<p><a href="${escapeHtml(order.tracking_url)}">Track your delivery</a></p>` : ""}`
    : "";
  const html = `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#14243a"><h1 style="color:#1264d8">CCTV Care</h1><p>Hello ${escapeHtml(order.customer_name)},</p><p>${messages[event]}</p><p><strong>Order reference: ${escapeHtml(order.order_number)}</strong></p><table style="width:100%;border-collapse:collapse">${itemRows}</table><p>Items: <strong>${escapeHtml(money(Number(order.subtotal), order.currency))}</strong></p><p>Delivery: <strong>${escapeHtml(money(Number(order.delivery_fee), order.currency))}</strong></p><p>Total: <strong>${escapeHtml(money(Number(order.total), order.currency))}</strong></p>${tracking}<p>Thank you for choosing CCTV Care.</p></div>`;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [order.customer_email], subject: subjects[event], html }),
      cache: "no-store",
    });
    const result = await response.json().catch(() => ({})) as { id?: string; message?: string };
    if (!response.ok) throw new Error(result.message || "Email provider rejected the message");
    await admin.from("order_email_notifications").update({
      status: "sent", provider_message_id: result.id || null, sent_at: new Date().toISOString(), error_message: null,
    }).eq("id", log.id);
    return { sent: true as const };
  } catch (error) {
    await admin.from("order_email_notifications").update({
      status: "failed", error_message: error instanceof Error ? error.message.slice(0, 500) : "Email delivery failed",
    }).eq("id", log.id);
    return { sent: false as const, reason: "delivery_failed" as const };
  }
}
