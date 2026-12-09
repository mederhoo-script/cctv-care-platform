"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";

export async function updateEnquiryStatus(formData: FormData): Promise<void> {
  const id = String(formData.get("enquiryId") || "");
  const status = String(formData.get("status") || "");
  if (!/^[0-9a-f-]{36}$/i.test(id) || !["new", "in_progress", "resolved", "spam"].includes(status)) return;

  const { db } = await requireAdmin();
  await db.from("contact_requests").update({ status }).eq("id", id);
  revalidatePath("/admin/enquiries");
}
