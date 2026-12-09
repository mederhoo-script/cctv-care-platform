import "server-only";

import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

export type PaymentProvider = "paystack" | "flutterwave" | "monnify";

export function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" ? value as Record<string, unknown> : {};
}

export type PayableOrder = {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  currency: string;
  total: number;
};

export type VerifiedPayment = {
  success: boolean;
  reference: string;
  transactionId: string;
  amount: number;
  currency: string;
  status: string;
};

function configured(provider: PaymentProvider) {
  if (provider === "paystack") return Boolean(process.env.PAYSTACK_SECRET_KEY);
  if (provider === "flutterwave") return Boolean(process.env.FLW_SECRET_KEY && process.env.FLW_SECRET_HASH);
  return Boolean(process.env.MONNIFY_API_KEY && process.env.MONNIFY_SECRET_KEY && process.env.MONNIFY_CONTRACT_CODE);
}

export function availablePaymentProviders(): PaymentProvider[] {
  return (["paystack", "flutterwave", "monnify"] as const).filter(configured);
}

export function defaultPaymentProvider(): PaymentProvider {
  const requested = process.env.DEFAULT_PAYMENT_PROVIDER?.toLowerCase();
  if (requested === "flutterwave" || requested === "monnify" || requested === "paystack") {
    if (configured(requested)) return requested;
  }
  return configured("paystack") ? "paystack" : availablePaymentProviders()[0] || "paystack";
}

export async function configuredDefaultPaymentProvider(): Promise<PaymentProvider> {
  const fallback = defaultPaymentProvider();
  try {
    const db = createAdminClient();
    if (!db) return fallback;
    const { data } = await db.from("site_settings").select("value").eq("key", "payments").maybeSingle();
    const value = data?.value as { default_provider?: unknown } | null;
    const selected = value?.default_provider;
    if ((selected === "paystack" || selected === "flutterwave" || selected === "monnify") &&
      availablePaymentProviders().includes(selected)) return selected;
  } catch {
    // Keep the environment-configured provider as the safe fallback.
  }
  return fallback;
}

export function newPaymentReference(orderNumber: string) {
  return `CC-${orderNumber.replace(/[^a-zA-Z0-9-]/g, "")}-${randomUUID().replace(/-/g, "").slice(0, 16)}`;
}

function siteUrl() {
  const value = process.env.NEXT_PUBLIC_SITE_URL;
  if (!value) throw new Error("NEXT_PUBLIC_SITE_URL is not configured.");
  return value.replace(/\/$/, "");
}

async function responseJson(response: Response) {
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok || !data || typeof data !== "object") {
    throw new Error("The payment provider could not process the request.");
  }
  return data as Record<string, unknown>;
}

export async function initializeProviderPayment(
  provider: PaymentProvider,
  order: PayableOrder,
  reference: string,
): Promise<{ authorizationUrl: string }> {
  if (order.currency !== "NGN") {
    throw new Error("Online checkout is currently available for NGN orders only.");
  }

  const callback = `${siteUrl()}/payments/${provider}/callback`;
  const amount = Number(order.total);
  if (!Number.isFinite(amount) || amount <= 0) throw new Error("Invalid order total.");

  if (provider === "paystack") {
    const response = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: order.customer_email,
        amount: Math.round(amount * 100),
        currency: order.currency,
        reference,
        callback_url: callback,
        metadata: { order_id: order.id, order_number: order.order_number },
      }),
      cache: "no-store",
    });
    const data = await responseJson(response);
    const authorizationUrl = asRecord(data.data).authorization_url;
    if (data.status !== true || typeof authorizationUrl !== "string") {
      throw new Error("Paystack did not return a checkout link.");
    }
    return { authorizationUrl };
  }

  if (provider === "flutterwave") {
    const response = await fetch("https://api.flutterwave.com/v3/payments", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.FLW_SECRET_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tx_ref: reference,
        amount,
        currency: order.currency,
        redirect_url: callback,
        customer: {
          email: order.customer_email,
          name: order.customer_name,
          phonenumber: order.customer_phone,
        },
        customizations: { title: "CCTV Care", description: `Payment for order ${order.order_number}` },
        meta: { order_id: order.id, order_number: order.order_number },
      }),
      cache: "no-store",
    });
    const data = await responseJson(response);
    const authorizationUrl = asRecord(data.data).link;
    if (data.status !== "success" || typeof authorizationUrl !== "string") {
      throw new Error("Flutterwave did not return a checkout link.");
    }
    return { authorizationUrl };
  }

  const baseUrl = (process.env.MONNIFY_BASE_URL || "https://sandbox.monnify.com").replace(/\/$/, "");
  const credentials = Buffer.from(`${process.env.MONNIFY_API_KEY}:${process.env.MONNIFY_SECRET_KEY}`).toString("base64");
  const authResponse = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: "POST",
    headers: { Authorization: `Basic ${credentials}`, "Content-Type": "application/json" },
    cache: "no-store",
  });
  const auth = await responseJson(authResponse);
  const token = asRecord(auth.responseBody).accessToken;
  if (auth.requestSuccessful !== true || typeof token !== "string") {
    throw new Error("Monnify authentication failed.");
  }

  const initResponse = await fetch(`${baseUrl}/api/v1/merchant/transactions/init-transaction`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      amount,
      customerName: order.customer_name,
      customerEmail: order.customer_email,
      paymentReference: reference,
      paymentDescription: `CCTV Care order ${order.order_number}`,
      currencyCode: order.currency,
      contractCode: process.env.MONNIFY_CONTRACT_CODE,
      redirectUrl: callback,
      paymentMethods: ["CARD", "ACCOUNT_TRANSFER", "USSD"],
      metadata: { orderId: order.id, orderNumber: order.order_number },
    }),
    cache: "no-store",
  });
  const initialized = await responseJson(initResponse);
  const authorizationUrl = asRecord(initialized.responseBody).checkoutUrl;
  if (initialized.requestSuccessful !== true || typeof authorizationUrl !== "string") {
    throw new Error("Monnify did not return a checkout link.");
  }
  return { authorizationUrl };
}

async function monnifyAccessToken() {
  const baseUrl = (process.env.MONNIFY_BASE_URL || "https://sandbox.monnify.com").replace(/\/$/, "");
  const credentials = Buffer.from(`${process.env.MONNIFY_API_KEY}:${process.env.MONNIFY_SECRET_KEY}`).toString("base64");
  const response = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: "POST",
    headers: { Authorization: `Basic ${credentials}`, "Content-Type": "application/json" },
    cache: "no-store",
  });
  const data = await responseJson(response);
  if (data.requestSuccessful !== true || typeof asRecord(data.responseBody).accessToken !== "string") {
    throw new Error("Monnify authentication failed.");
  }
  return { baseUrl, token: asRecord(data.responseBody).accessToken as string };
}

export async function verifyProviderPayment(
  provider: PaymentProvider,
  reference: string,
  transactionId?: string,
): Promise<VerifiedPayment> {
  if (provider === "paystack") {
    const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` },
      cache: "no-store",
    });
    const result = await responseJson(response);
    const tx = asRecord(result.data);
    return {
      success: result.status === true && tx?.status === "success" && tx?.reference === reference,
      reference: String(tx?.reference || ""),
      transactionId: String(tx?.id || ""),
      amount: Number(tx?.amount) / 100,
      currency: String(tx?.currency || ""),
      status: String(tx?.status || ""),
    };
  }

  if (provider === "flutterwave") {
    if (!transactionId || !/^\d+$/.test(transactionId)) throw new Error("Missing Flutterwave transaction ID.");
    const response = await fetch(`https://api.flutterwave.com/v3/transactions/${encodeURIComponent(transactionId)}/verify`, {
      headers: { Authorization: `Bearer ${process.env.FLW_SECRET_KEY}` },
      cache: "no-store",
    });
    const result = await responseJson(response);
    const tx = asRecord(result.data);
    return {
      success: result.status === "success" && tx?.status === "successful" && tx?.tx_ref === reference,
      reference: String(tx?.tx_ref || ""),
      transactionId: String(tx?.id || transactionId),
      amount: Number(tx?.amount),
      currency: String(tx?.currency || ""),
      status: String(tx?.status || ""),
    };
  }

  const { baseUrl, token } = await monnifyAccessToken();
  const response = await fetch(
    `${baseUrl}/api/v2/merchant/transactions/query?paymentReference=${encodeURIComponent(reference)}`,
    { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" },
  );
  const result = await responseJson(response);
  const tx = asRecord(result.responseBody);
  return {
    success: result.requestSuccessful === true && tx?.paymentStatus === "PAID" && tx?.paymentReference === reference,
    reference: String(tx?.paymentReference || ""),
    transactionId: String(tx?.transactionReference || ""),
    amount: Number(tx?.amountPaid),
    currency: String(tx?.currencyCode || ""),
    status: String(tx?.paymentStatus || ""),
  };
}

export function safeEqualHex(expected: string, received: string) {
  if (!/^[a-f0-9]+$/i.test(expected) || !/^[a-f0-9]+$/i.test(received)) return false;
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(received, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function verifyPaystackWebhook(rawBody: string, headers: Headers) {
  const signingSecret = process.env.PAYSTACK_WEBHOOK_SECRET;
  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  const modern = headers.get("paystack-signature");
  if (modern && signingSecret) {
    const parts = modern.split(",");
    const timestamp = parts.find((part) => part.trim().startsWith("t="))?.split("=").slice(1).join("=");
    const signatures = parts.filter((part) => part.trim().startsWith("v1=")).map((part) => part.trim().slice(3).split(":").pop() || "");
    const seconds = Number(timestamp);
    if (!Number.isFinite(seconds) || Math.abs(Date.now() / 1000 - seconds) > 300) return false;
    const expected = createHmac("sha512", signingSecret).update(`${timestamp}.${rawBody}`).digest("hex");
    return signatures.some((signature) => safeEqualHex(expected, signature));
  }
  const legacy = headers.get("x-paystack-signature");
  if (!legacy || !secretKey) return false;
  const expected = createHmac("sha512", secretKey).update(rawBody).digest("hex");
  return safeEqualHex(expected, legacy);
}

export function verifyFlutterwaveWebhook(headers: Headers) {
  const secret = process.env.FLW_SECRET_HASH;
  const received = headers.get("verif-hash");
  if (!secret || !received) return false;
  const a = Buffer.from(secret);
  const b = Buffer.from(received);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function verifyMonnifyWebhook(rawBody: string, headers: Headers) {
  const secret = process.env.MONNIFY_SECRET_KEY;
  const signature = headers.get("monnify-signature");
  if (!secret || !signature) return false;
  const expected = createHmac("sha512", secret).update(rawBody).digest("hex");
  return safeEqualHex(expected, signature);
}
