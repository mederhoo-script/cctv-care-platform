"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { availablePaymentProviders, testPaymentGatewayConnection, type PaymentProvider } from "@/lib/payments/providers";
import { getGatewayConfig, saveGatewayConfig } from "@/lib/payments/credentials";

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
    const name = textValue(form, "name", 100);
    const phone = textValue(form, "phone", 30);
    const whatsapp = textValue(form, "whatsapp", 20).replace(/\D/g, "");
    const email = textValue(form, "email", 254);
    value = {
      name,
      tagline: textValue(form, "tagline", 220),
      phone,
      whatsapp,
      email,
      address: textValue(form, "address", 300),
      support_hours: textValue(form, "support_hours", 160),
    };
    if (!name || !phone || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      throw new Error("Enter a business name, phone number and valid email address.");
    }
  } else if (key === "brand") {
    const primary = textValue(form, "primary", 7);
    const secondary = textValue(form, "secondary", 7);
    const background = textValue(form, "background", 7);
    if (![primary, secondary, background].every(color => /^#[0-9a-f]{6}$/i.test(color))) throw new Error("Use valid six-digit hex colours.");
    value = { primary, secondary, background };
  } else if (key === "storefront") {
    value = {
      currency: "NGN",
      show_prices: form.get("show_prices") === "on",
      allow_customer_registration: form.get("allow_customer_registration") === "on",
    };
  } else if (key === "payments") {
    const provider = textValue(form, "default_provider", 20);
    if (!(["paystack", "flutterwave", "monnify"] as string[]).includes(provider) || !(await availablePaymentProviders()).includes(provider as PaymentProvider)) {
      throw new Error("Choose a payment gateway with valid server credentials configured.");
    }
    value = { default_provider: provider };
  } else if (key === "homepage") {
    value = {
      eyebrow: textValue(form, "eyebrow", 100),
      title: textValue(form, "title", 160),
      description: textValue(form, "description", 400),
      primary_cta: textValue(form, "primary_cta", 60),
      secondary_cta: textValue(form, "secondary_cta", 60),
    };
    if (!value.title || !value.description || !value.primary_cta || !value.secondary_cta) {
      throw new Error("Complete the homepage title, description and button labels.");
    }
  } else if (key === "seo") {
    const title = textValue(form, "title", 160);
    const description = textValue(form, "description", 320);
    value = {
      title,
      description,
      keywords: textValue(form, "keywords", 500),
    };
    if (!title || !description) throw new Error("SEO title and description are required.");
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


export async function savePaymentGateway(form: FormData): Promise<void> {
  const { user } = await requireAdmin();
  const provider = textValue(form, "provider", 20) as PaymentProvider;
  if (!["paystack", "flutterwave", "monnify"].includes(provider)) throw new Error("Unsupported payment gateway.");

  let failure = "";
  try {
    const current = await getGatewayConfig(provider);
    const supplied = (key: string) => textValue(form, key, 500);
    const secretKey = supplied("secret_key") || current.secretKey || "";
    const webhookSecret = supplied("webhook_secret") || current.webhookSecret || "";
    const apiKey = supplied("api_key") || current.apiKey || "";
    const contractCode = supplied("contract_code") || current.contractCode || "";
    const mode = supplied("mode");
    if (mode !== "test" && mode !== "live") throw new Error("Choose test or live mode.");

    const enabled = form.get("enabled") === "on";
    if (enabled && provider === "paystack") {
      const expectedPrefix = mode === "test" ? "sk_test_" : "sk_live_";
      if (!secretKey.startsWith(expectedPrefix)) throw new Error(`The Paystack secret key does not match the selected ${mode} environment.`);
    }
    if (enabled && provider === "flutterwave") {
      const matchesMode = mode === "test"
        ? secretKey.startsWith("FLWSECK_TEST-")
        : secretKey.startsWith("FLWSECK-") && !secretKey.startsWith("FLWSECK_TEST-");
      if (!matchesMode) throw new Error(`The Flutterwave secret key does not match the selected ${mode} environment.`);
    }

    const baseUrl = provider === "monnify"
      ? mode === "test" ? "https://sandbox.monnify.com" : "https://api.monnify.com"
      : current.baseUrl;

    await saveGatewayConfig(provider, {
      enabled,
      mode,
      secretKey,
      webhookSecret: provider === "monnify" ? secretKey : provider === "paystack" ? (webhookSecret || secretKey) : webhookSecret,
      apiKey,
      contractCode,
      baseUrl,
    }, user.id);
  } catch (error) {
    failure = error instanceof Error ? error.message : "Gateway settings could not be saved.";
  }

  if (failure) redirect("/admin/settings?gatewaySave=failed&gatewayMessage=" + encodeURIComponent(failure));
  revalidatePath("/admin/settings");
  revalidatePath("/checkout/complete");
  revalidatePath("/account/orders");
  redirect("/admin/settings?saved=gateway-" + provider);
}


export async function testPaymentGateway(form: FormData): Promise<void> {
  await requireAdmin();
  const provider = textValue(form, "provider", 20) as PaymentProvider;
  if (!["paystack", "flutterwave", "monnify"].includes(provider)) throw new Error("Unsupported payment gateway.");
  let failure = "";
  try {
    await testPaymentGatewayConnection(provider);
  } catch (error) {
    failure = error instanceof Error ? error.message : "The provider connection test failed.";
  }
  if (failure) redirect("/admin/settings?gatewayTest=failed-" + provider + "&gatewayTestMessage=" + encodeURIComponent(failure));
  redirect("/admin/settings?gatewayTest=success-" + provider);
}
