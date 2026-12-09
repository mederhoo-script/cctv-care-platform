"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";

const statuses = ["pending_review","confirmed","processing","ready_for_dispatch","dispatched","delivered","cancelled"] as const;

export async function updateOrderStatus(formData: FormData): Promise<void> {
  const id = String(formData.get("orderId") || "");
  const status = String(formData.get("status") || "");
  if (!/^[0-9a-f-]{36}$/i.test(id) || !statuses.includes(status as typeof statuses[number])) return;
  const { db } = await requireAdmin();
  const { data: order } = await db.from("orders").select("payment_status").eq("id", id).maybeSingle();
  if (!order || order.payment_status === "pending") return;
  await db.from("orders").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/admin/orders");
  revalidatePath("/account/orders");
}

export async function updateDeliveryFee(formData: FormData): Promise<void> {
  const id = String(formData.get("orderId") || "");
  const rawFee = String(formData.get("deliveryFee") || "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(id) || !/^\d{1,10}(\.\d{1,2})?$/.test(rawFee)) return;

  const fee = Number(rawFee);
  if (!Number.isFinite(fee) || fee < 0 || fee > 9999999999.99) return;

  const { db } = await requireAdmin();
  const { data: order } = await db.from("orders")
    .select("subtotal,payment_status").eq("id", id).maybeSingle();
  if (!order || (order.payment_status !== "not_started" && order.payment_status !== "failed")) return;

  const total = Number(order.subtotal) + fee;
  if (!Number.isFinite(total) || total > 9999999999.99) return;

  await db.from("orders").update({
    delivery_fee: fee,
    total,
    payment_status: "not_started",
    updated_at: new Date().toISOString(),
  }).eq("id", id).in("payment_status", ["not_started", "failed"]);

  revalidatePath("/admin/orders");
  revalidatePath("/account/orders");
}
