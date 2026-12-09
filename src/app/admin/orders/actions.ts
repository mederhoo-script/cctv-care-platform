"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";

const statuses = ["confirmed","processing","ready_for_dispatch","dispatched","delivered","cancelled"] as const;

export async function updateOrderStatus(formData: FormData): Promise<void> {
  const id = String(formData.get("orderId") || "");
  const status = String(formData.get("status") || "");
  if (!/^[0-9a-f-]{36}$/i.test(id) || !statuses.includes(status as typeof statuses[number])) return;
  const { db } = await requireAdmin();
  const { data: order } = await db.from("orders").select("payment_status").eq("id", id).maybeSingle();
  if (!order || order.payment_status !== "paid") return;
  await db.from("orders").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/admin/orders");
  revalidatePath("/account/orders");
}
