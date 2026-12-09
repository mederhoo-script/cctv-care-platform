"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

function textValue(form: FormData, key: string, max: number) {
  const value = String(form.get(key) || "").trim();
  if (value.length > max) throw new Error(`${key} is too long.`);
  return value;
}

export async function saveAdminSettings(form: FormData): Promise<void> {
  const { user } = await requireAdmin();
  const key = String(form.get("settingsKey") || "");
  let value: Record<string, string | boolean>;

  if (key === "business") {
    const phone = textValue(form, "phone", 30);
    const whatsapp = textValue(form, "whatsapp", 20).replace(/\D/g, "");
    value = {
      name: textValue(form, "name", 100),
      tagline: textValue(form, "tagline", 220),
      phone,
      whatsapp,
      email: textValue(form, "email", 254),
      address: textValue(form, "address", 300),
      support_hours: textValue(form, "support_hours", 160),
    };
    if (!value.name || !phone || (value.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email))) {
      throw new Error("Enter a business name, phone number and valid email address.");
    }
  } else if (key === "storefront") {
    value = {
      currency: "NGN",
      show_prices: form.get("show_prices") === "on",
      allow_customer_registration: form.get("allow_customer_registration") === "on",
      quote_only_without_price: form.get("quote_only_without_price") === "on",
    };
  } else if (key === "seo") {
    value = {
      title: textValue(form, "title", 160),
      description: textValue(form, "description", 320),
      keywords: textValue(form, "keywords", 500),
    };
    if (!value.title || !value.description) throw new Error("SEO title and description are required.");
  } else {
    throw new Error("Unknown settings section.");
  }

  const admin = createAdminClient();
  const { error } = await admin.from("site_settings").upsert({
    key, value, updated_at: new Date().toISOString(), updated_by: user.id,
  }, { onConflict: "key" });
  if (error) throw new Error("Settings could not be saved. Confirm migration 0018 has been applied.");
  revalidatePath("/", "layout");
  revalidatePath("/admin/settings");
  redirect("/admin/settings?saved=" + key);
}
