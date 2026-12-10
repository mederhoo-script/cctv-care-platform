import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import type { PaymentProvider } from "@/lib/payments/providers";

export type GatewayConfig = {
  enabled: boolean;
  mode: "test" | "live";
  secretKey?: string;
  webhookSecret?: string;
  apiKey?: string;
  contractCode?: string;
  baseUrl?: string;
};

type StoredConfig = GatewayConfig;
const providers: PaymentProvider[] = ["paystack", "flutterwave", "monnify"];

function encryptionKey() {
  const raw = process.env.PAYMENT_CREDENTIALS_ENCRYPTION_KEY || "";
  let key: Buffer;
  if (/^[a-f0-9]{64}$/i.test(raw)) key = Buffer.from(raw, "hex");
  else {
    try { key = Buffer.from(raw, "base64"); } catch { key = Buffer.alloc(0); }
  }
  if (key.length !== 32) throw new Error("Payment credential encryption is not configured. Add a 32-byte PAYMENT_CREDENTIALS_ENCRYPTION_KEY in the hosting environment.");
  return key;
}

function encrypt(value: StoredConfig) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return { version: 1, iv: iv.toString("base64"), tag: cipher.getAuthTag().toString("base64"), data: encrypted.toString("base64") };
}

function decrypt(value: unknown): StoredConfig | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (record.version !== 1 || typeof record.iv !== "string" || typeof record.tag !== "string" || typeof record.data !== "string") return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(record.iv, "base64"));
    decipher.setAuthTag(Buffer.from(record.tag, "base64"));
    const raw = Buffer.concat([decipher.update(Buffer.from(record.data, "base64")), decipher.final()]).toString("utf8");
    const parsed = JSON.parse(raw) as StoredConfig;
    if (typeof parsed.enabled !== "boolean" || !["test", "live"].includes(parsed.mode)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function envConfig(provider: PaymentProvider): GatewayConfig {
  if (provider === "paystack") return {
    enabled: Boolean(process.env.PAYSTACK_SECRET_KEY),
    mode: process.env.PAYSTACK_SECRET_KEY?.startsWith("sk_test_") ? "test" : "live",
    secretKey: process.env.PAYSTACK_SECRET_KEY,
    webhookSecret: process.env.PAYSTACK_WEBHOOK_SECRET || process.env.PAYSTACK_SECRET_KEY,
  };
  if (provider === "flutterwave") return {
    enabled: Boolean(process.env.FLW_SECRET_KEY && process.env.FLW_SECRET_HASH),
    mode: process.env.FLW_SECRET_KEY?.startsWith("FLWSECK_TEST") ? "test" : "live",
    secretKey: process.env.FLW_SECRET_KEY,
    webhookSecret: process.env.FLW_SECRET_HASH,
  };
  return {
    enabled: Boolean(process.env.MONNIFY_API_KEY && process.env.MONNIFY_SECRET_KEY && process.env.MONNIFY_CONTRACT_CODE),
    mode: (process.env.MONNIFY_BASE_URL || "").includes("sandbox") ? "test" : "live",
    apiKey: process.env.MONNIFY_API_KEY,
    secretKey: process.env.MONNIFY_SECRET_KEY,
    contractCode: process.env.MONNIFY_CONTRACT_CODE,
    baseUrl: process.env.MONNIFY_BASE_URL || "https://sandbox.monnify.com",
  };
}

export async function getGatewayConfig(provider: PaymentProvider): Promise<GatewayConfig> {
  const fallback = envConfig(provider);
  try {
    const db = createAdminClient();
    const { data, error } = await db.from("payment_gateway_credentials").select("encrypted_config").eq("provider", provider).maybeSingle();
    if (error || !data) return fallback;
    const stored = decrypt(data.encrypted_config);
    if (!stored) throw new Error("Saved gateway credentials cannot be decrypted. Check the encryption key.");
    return { ...fallback, ...stored };
  } catch (error) {
    if (error instanceof Error && error.message.includes("cannot be decrypted")) throw error;
    return fallback;
  }
}

export async function saveGatewayConfig(provider: PaymentProvider, config: GatewayConfig, updatedBy: string) {
  if (!providers.includes(provider)) throw new Error("Unsupported payment gateway.");
  const required = provider === "monnify"
    ? Boolean(config.apiKey && config.secretKey && config.contractCode)
    : provider === "paystack"
      ? Boolean(config.secretKey)
      : Boolean(config.secretKey && config.webhookSecret);
  if (config.enabled && !required) throw new Error("Enter all required credentials before enabling this gateway.");
  const db = createAdminClient();
  const { error } = await db.from("payment_gateway_credentials").upsert({
    provider,
    encrypted_config: encrypt(config),
    updated_by: updatedBy,
    updated_at: new Date().toISOString(),
  }, { onConflict: "provider" });
  if (error) throw new Error("Gateway settings could not be saved. Apply migration 0020 and verify the database configuration.");
}

export async function paymentGatewayStatus() {
  const entries = await Promise.all(providers.map(async provider => {
    try {
      const db = createAdminClient();
      const { data, error } = await db.from("payment_gateway_credentials")
        .select("encrypted_config,updated_at").eq("provider", provider).maybeSingle();
      if (error) throw new Error("Could not read saved credentials from Supabase. Check migration 0020 and service-role access.");
      const stored = data ? decrypt(data.encrypted_config) : null;
      if (data && !stored) throw new Error("A saved credential record exists but cannot be decrypted. Check PAYMENT_CREDENTIALS_ENCRYPTION_KEY.");
      const config = stored || envConfig(provider);
      const complete = provider === "monnify"
        ? Boolean(config.apiKey && config.secretKey && config.contractCode)
        : provider === "paystack"
          ? Boolean(config.secretKey)
          : Boolean(config.secretKey && config.webhookSecret);
      return {
        provider,
        enabled: config.enabled && complete,
        configured: complete,
        mode: config.mode,
        storage: stored ? "database" as const : complete ? "environment" as const : "missing" as const,
        updatedAt: data?.updated_at || null,
        error: null,
      };
    } catch (error) {
      return {
        provider,
        enabled: false,
        configured: false,
        mode: "test" as const,
        storage: "error" as const,
        updatedAt: null,
        error: error instanceof Error ? error.message : "Could not inspect saved gateway credentials.",
      };
    }
  }));
  return entries;
}
