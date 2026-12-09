"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export async function saveDeliveryRate(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get("id") || "").trim();
  const state = String(formData.get("state") || "").trim();
  const city = String(formData.get("city") || "").trim();
  const rawFee = String(formData.get("fee") || "").trim();
  const isActive = formData.get("isActive") === "on";
  if (state.length < 2 || state.length > 100 || city.length > 100 || !/^\d{1,10}(\.\d{1,2})?$/.test(rawFee)) return;
  const fee = Number(rawFee);
  if (!Number.isFinite(fee) || fee < 0 || fee > 9999999999.99) return;

  const admin = createAdminClient();
  const values = { state, city: city || null, fee, currency: "NGN", is_active: isActive, updated_at: new Date().toISOString() };
  if (id && /^[0-9a-f-]{36}$/i.test(id)) {
    await admin.from("delivery_rates").update(values).eq("id", id);
  } else {
    const { data: all } = await admin.from("delivery_rates").select("id,state,city").ilike("state", state);
    const found = all?.find((rate) => (rate.city || "").toLowerCase() === city.toLowerCase());
    if (found) await admin.from("delivery_rates").update(values).eq("id", found.id);
    else await admin.from("delivery_rates").insert(values);
  }
  revalidatePath("/admin/shipping");
}

export async function deleteDeliveryRate(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get("id") || "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  const admin = createAdminClient();
  await admin.from("delivery_rates").delete().eq("id", id);
  revalidatePath("/admin/shipping");
}
