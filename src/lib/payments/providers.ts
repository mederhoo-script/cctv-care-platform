import "server-only";

import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { getGatewayConfig, paymentGatewayStatus } from "@/lib/payments/credentials";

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

export class PaymentProviderError extends Error {
  readonly definitive: boolean;
  readonly statusCode?: number;
  constructor(message: string, definitive = false, statusCode?: number) {
    super(message);
    this.name = "PaymentProviderError";
    this.definitive = definitive;
    this.statusCode = statusCode;
  }
}

export type VerifiedPayment = {
  success: boolean;
  reference: string;
  transactionId: string;
  amount: number;
  currency: string;
  status: string;
};

export async function availablePaymentProviders(): Promise<PaymentProvider[]> {
  const statuses = await paymentGatewayStatus();
  return statuses.filter(item => item.enabled).map(item => item.provider);
}

export async function defaultPaymentProvider(): Promise<PaymentProvider> {
  const available = await availablePaymentProviders();
  return available.includes("paystack") ? "paystack" : available[0] || "paystack";
}

export async function configuredDefaultPaymentProvider(): Promise<PaymentProvider> {
  const fallback = await defaultPaymentProvider();
  try {
    const db = createAdminClient();
    const { data } = await db.from("site_settings").select("value").eq("key", "payments").maybeSingle();
    const value = data?.value as { default_provider?: unknown } | null;
    const selected = value?.default_provider;
    if ((selected === "paystack" || selected === "flutterwave" || selected === "monnify")
      && (await availablePaymentProviders()).includes(selected)) return selected;
  } catch {
    // Keep the first configured gateway as a safe fallback.
  }
  return fallback;
}

export function newPaymentReference(orderNumber: string) {
  return `CC-${orderNumber.replace(/[^a-zA-Z0-9-]/g, "")}-${randomUUID().replace(/-/g, "").slice(0, 16)}`;
}

function siteUrl() {
  const value = process.env.NEXT_PUBLIC_SITE_URL;
  if (!value) {
    throw new PaymentProviderError("The website URL is not configured. Set NEXT_PUBLIC_SITE_URL in the hosting environment.", true);
  }
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:" || !parsed.host) throw new Error("invalid");
    return parsed.origin;
  } catch {
    throw new PaymentProviderError("NEXT_PUBLIC_SITE_URL must be a valid HTTPS website URL.", true);
  }
}

async function responseJson(response: Response) {
  const data: unknown = await response.json().catch(() => null);
  const record = asRecord(data);
  if (!response.ok || !data || typeof data !== "object") {
    const providerMessage = [record.message, record.error, asRecord(record.data).message]
      .find((value): value is string => typeof value === "string" && value.trim().length > 0);
    const suffix = providerMessage ? `: ${providerMessage.slice(0, 240)}` : ` (HTTP ${response.status})`;
    throw new PaymentProviderError(`Payment provider request failed${suffix}`, response.status >= 400 && response.status < 500 && response.status !== 408 && response.status !== 429, response.status);
  }
  return record;
}

export async function initializeProviderPayment(
  provider: PaymentProvider,
  order: PayableOrder,
  reference: string,
): Promise<{ authorizationUrl: string }> {
  if (order.currency !== "NGN") {
    throw new PaymentProviderError("Online checkout is currently available for NGN orders only.", true);
  }

  // Validate local configuration before contacting the provider. These failures
  // cannot have created a provider-side transaction, so they must not strand
  // the order in a pending state.
  const callback = `${siteUrl()}/payments/${provider}/callback`;
  const amount = Number(order.total);
  if (!Number.isFinite(amount) || amount <= 0) throw new PaymentProviderError("Invalid order total.", true);
  let config;
  try {
    config = await getGatewayConfig(provider);
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Saved gateway credentials could not be read.";
    throw new PaymentProviderError(detail.slice(0, 220), true);
  }
  if (!config.enabled) throw new PaymentProviderError("This payment gateway is not enabled or is missing credentials.", true);

  if (provider === "paystack") {
    const response = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.secretKey}`,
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
      signal: AbortSignal.timeout(20000),
    });
    const data = await responseJson(response);
    const authorizationUrl = asRecord(data.data).authorization_url;
    if (data.status !== true || typeof authorizationUrl !== "string" || !/^https:\/\//i.test(authorizationUrl)) {
      const message = typeof data.message === "string" ? data.message : "Paystack did not return a valid checkout link.";
      throw new PaymentProviderError(message.slice(0, 240), true);
    }
    return { authorizationUrl };
  }

  if (provider === "flutterwave") {
    const response = await fetch("https://api.flutterwave.com/v3/payments", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.secretKey}`,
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
    if (data.status !== "success" || typeof authorizationUrl !== "string" || !/^https:\/\//i.test(authorizationUrl)) {
      const message = typeof data.message === "string" ? data.message : "Flutterwave did not return a valid checkout link.";
      throw new Error(message.slice(0, 240));
    }
    return { authorizationUrl };
  }

  const baseUrl = (config.baseUrl || "https://sandbox.monnify.com").replace(/\/$/, "");
  const credentials = Buffer.from(`${config.apiKey}:${config.secretKey}`).toString("base64");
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
      contractCode: config.contractCode,
      redirectUrl: callback,
      paymentMethods: ["CARD", "ACCOUNT_TRANSFER", "USSD"],
      metadata: { orderId: order.id, orderNumber: order.order_number },
    }),
    cache: "no-store",
  });
  const initialized = await responseJson(initResponse);
  const authorizationUrl = asRecord(initialized.responseBody).checkoutUrl;
  if (initialized.requestSuccessful !== true || typeof authorizationUrl !== "string" || !/^https:\/\//i.test(authorizationUrl)) {
    const message = typeof initialized.responseMessage === "string" ? initialized.responseMessage : "Monnify did not return a valid checkout link.";
    throw new Error(message.slice(0, 240));
  }
  return { authorizationUrl };
}

async function monnifyAccessToken() {
  const config = await getGatewayConfig("monnify");
  if (!config.apiKey || !config.secretKey || !config.contractCode) throw new Error("Monnify credentials are incomplete.");
  const baseUrl = (config.baseUrl || "https://sandbox.monnify.com").replace(/\/$/, "");
  const credentials = Buffer.from(`${config.apiKey}:${config.secretKey}`).toString("base64");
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
  const config = await getGatewayConfig(provider);
  if (provider === "paystack" && !config.secretKey) throw new Error("Paystack credentials are incomplete.");
  if (provider === "flutterwave" && (!config.secretKey || !config.webhookSecret)) throw new Error("Flutterwave credentials are incomplete.");
  if (provider === "monnify" && (!config.apiKey || !config.secretKey || !config.contractCode)) throw new Error("Monnify credentials are incomplete.");
  if (provider === "paystack") {
    const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${config.secretKey}` },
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
      headers: { Authorization: `Bearer ${config.secretKey}` },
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

export async function testPaymentGatewayConnection(provider: PaymentProvider): Promise<string> {
  const config = await getGatewayConfig(provider);
  const credentialsComplete = provider === "monnify"
    ? Boolean(config.apiKey && config.secretKey && config.contractCode)
    : provider === "flutterwave"
      ? Boolean(config.secretKey && config.webhookSecret)
      : Boolean(config.secretKey);
  if (!credentialsComplete) throw new Error("Save the required gateway credentials before testing.");

  if (provider === "paystack") {
    if (!/^sk_(test|live)_/.test(config.secretKey || "")) {
      throw new Error("Paystack requires a secret key beginning with sk_test_ or sk_live_. Do not use a public key (pk_).");
    }
    const response = await fetch("https://api.paystack.co/balance", {
      headers: { Authorization: `Bearer ${config.secretKey}` }, cache: "no-store",
    });
    const result = await responseJson(response);
    if (result.status !== true) throw new Error("Paystack did not accept these credentials.");
    return "Paystack connection successful.";
  }
  if (provider === "flutterwave") {
    const response = await fetch("https://api.flutterwave.com/v3/balances/NGN", {
      headers: { Authorization: `Bearer ${config.secretKey}` }, cache: "no-store",
    });
    const result = await responseJson(response);
    if (result.status !== "success") throw new Error("Flutterwave did not accept these credentials.");
    return "Flutterwave connection successful.";
  }
  const { token } = await monnifyAccessToken();
  if (!token) throw new Error("Monnify authentication failed.");
  return "Monnify authentication successful.";
}

export function safeEqualHex(expected: string, received: string) {
  if (!/^[a-f0-9]+$/i.test(expected) || !/^[a-f0-9]+$/i.test(received)) return false;
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(received, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function verifyPaystackWebhook(rawBody: string, headers: Headers) {
  const config = await getGatewayConfig("paystack");
  const signingSecret = config.webhookSecret;
  const secretKey = config.secretKey;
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

export async function verifyFlutterwaveWebhook(headers: Headers) {
  const config = await getGatewayConfig("flutterwave");
  const secret = config.webhookSecret;
  const received = headers.get("verif-hash");
  if (!secret || !received) return false;
  const a = Buffer.from(secret);
  const b = Buffer.from(received);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function verifyMonnifyWebhook(rawBody: string, headers: Headers) {
  const config = await getGatewayConfig("monnify");
  const secret = config.secretKey;
  const signature = headers.get("monnify-signature");
  if (!secret || !signature) return false;
  const expected = createHmac("sha512", secret).update(rawBody).digest("hex");
  return safeEqualHex(expected, signature);
}
