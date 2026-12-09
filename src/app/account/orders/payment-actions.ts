"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  availablePaymentProviders,
  initializeProviderPayment,
  newPaymentReference,
  type PaymentProvider,
} from "@/lib/payments/providers";

export async function startOrderPayment(formData: FormData): Promise<void> {
  const orderId = String(formData.get("orderId") || "");
  const provider = String(formData.get("provider") || "") as PaymentProvider;
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) redirect("/account/orders?payment=invalid");
  if (!["paystack", "flutterwave", "monnify"].includes(provider)) redirect("/account/orders?payment=provider");
  if (!availablePaymentProviders().includes(provider)) redirect("/account/orders?payment=unavailable");

  const { db, user } = await requireUser();
  const { data: order } = await db.from("orders")
    .select("id,order_number,customer_name,customer_email,customer_phone,currency,total,delivery_fee,status,payment_status")
    .eq("id", orderId).eq("customer_id", user.id).maybeSingle();

  if (!order || order.status !== "confirmed" || order.delivery_fee === null || order.total === null
    || order.payment_status === "paid" || Number(order.total) <= 0) {
    redirect("/account/orders?payment=not-ready");
  }
  if (order.currency !== "NGN") redirect("/account/orders?payment=currency");

  const admin = createAdminClient();
  const { data: activeAttempt } = await admin.from("payment_attempts")
    .select("id,status,authorization_url")
    .eq("order_id", order.id).in("status", ["created", "pending"]).maybeSingle();

  if (activeAttempt?.authorization_url) redirect(activeAttempt.authorization_url);
  if (activeAttempt) redirect("/account/orders?payment=pending");

  const reference = newPaymentReference(order.order_number);
  const { error: insertError } = await admin.from("payment_attempts").insert({
    order_id: order.id,
    provider,
    provider_reference: reference,
    amount: Number(order.total),
    currency: order.currency,
    status: "created",
  });
  if (insertError) redirect("/account/orders?payment=try-again");
  await admin.from("orders").update({ payment_status: "pending", updated_at: new Date().toISOString() })
    .eq("id", order.id).eq("payment_status", order.payment_status);

  let authorizationUrl = "";
  try {
    const checkout = await initializeProviderPayment(provider, {
      id: order.id,
      order_number: order.order_number,
      customer_name: order.customer_name,
      customer_email: order.customer_email,
      customer_phone: order.customer_phone,
      currency: order.currency,
      total: Number(order.total),
    }, reference);

    authorizationUrl = checkout.authorizationUrl;
    await admin.from("payment_attempts").update({
      status: "pending",
      authorization_url: authorizationUrl,
      updated_at: new Date().toISOString(),
    }).eq("provider_reference", reference).eq("provider", provider);
  } catch {
    // The request may have reached the gateway even if our connection timed out.
    // Keep the attempt active so a second checkout cannot charge the customer twice.
    await admin.from("payment_attempts").update({
      status: "pending",
      updated_at: new Date().toISOString(),
    }).eq("provider_reference", reference).eq("provider", provider).eq("status", "created");
    await admin.from("orders").update({ payment_status: "pending", updated_at: new Date().toISOString() })
      .eq("id", order.id).neq("payment_status", "paid");
    redirect("/account/orders?payment=check-pending");
  }

  redirect(authorizationUrl);
}
