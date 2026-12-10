"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  availablePaymentProviders,
  initializeProviderPayment,
  newPaymentReference,
  verifyProviderPayment,
  type PaymentProvider,
  PaymentProviderError,
} from "@/lib/payments/providers";
import { sendOrderEmail } from "@/lib/notifications/order-email";

export async function startOrderPayment(formData: FormData): Promise<void> {
  const orderId = String(formData.get("orderId") || "");
  const provider = String(formData.get("provider") || "") as PaymentProvider;
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) redirect("/account/orders?payment=invalid");
  if (!["paystack", "flutterwave", "monnify"].includes(provider)) redirect("/account/orders?payment=provider");
  if (!(await availablePaymentProviders()).includes(provider)) redirect("/account/orders?payment=unavailable");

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
    .select("provider,authorization_url")
    .eq("order_id", order.id).in("status", ["created", "pending"]).maybeSingle();
  if (activeAttempt?.authorization_url) redirect(activeAttempt.authorization_url);
  if (activeAttempt) redirect("/account/orders?payment=pending");

  const reference = newPaymentReference(order.order_number);
  const { data: started, error: startError } = await admin.rpc("begin_order_payment", {
    p_order_id: order.id,
    p_provider: provider,
    p_provider_reference: reference,
  });
  if (startError) {
    redirect(startError.message.toLowerCase().includes("inventory")
      ? "/account/orders?payment=out-of-stock"
      : "/account/orders?payment=try-again");
  }
  if (!started) redirect("/account/orders?payment=pending");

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
  } catch (error) {
    const message = error instanceof Error ? error.message : "The payment provider could not initialize checkout.";
    // Keep a safe diagnostic in server logs. Never log credentials, request headers,
    // card data, or the full provider response.
    console.error("[payment-init] checkout initialization failed", {
      provider,
      reference,
      errorName: error instanceof Error ? error.name : "UnknownError",
      message: message.slice(0, 220),
    });
    if (error instanceof PaymentProviderError && error.definitive) {
      // A clear provider rejection (for example invalid credentials or invalid request)
      // is safe to close. Network timeouts and rate limits remain pending to prevent
      // a second charge when the provider may have accepted the original request.
      await admin.rpc("fail_payment_attempt", {
        p_provider: provider,
        p_provider_reference: reference,
      });
      redirect("/account/orders?payment=init-failed&reason=" + encodeURIComponent(message.slice(0, 180)));
    }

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

export async function checkOrderPaymentStatus(formData: FormData): Promise<void> {
  const orderId = String(formData.get("orderId") || "");
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) redirect("/account/orders?payment=invalid");

  const { db, user } = await requireUser();
  const { data: order } = await db.from("orders")
    .select("id,payment_status")
    .eq("id", orderId).eq("customer_id", user.id).maybeSingle();
  if (!order) redirect("/account/orders?payment=unmatched");
  if (order.payment_status === "paid") redirect("/account/orders?payment=verified");

  const admin = createAdminClient();
  const { data: attempt } = await admin.from("payment_attempts")
    .select("provider,provider_reference,provider_transaction_id,amount,currency,status")
    .eq("order_id", orderId).in("status", ["created", "pending"])
    .maybeSingle();

  if (!attempt) redirect("/account/orders?payment=not-confirmed");
  if (attempt.provider === "flutterwave" && !attempt.provider_transaction_id) {
    redirect("/account/orders?payment=flutterwave-check-pending");
  }

  let outcome: "verified" | "not-confirmed" | "check-pending" | "failed" = "check-pending";
  try {
    const verified = await verifyProviderPayment(
      attempt.provider as PaymentProvider,
      attempt.provider_reference,
      attempt.provider_transaction_id || undefined,
    );

    if (verified.success
      && verified.reference === attempt.provider_reference
      && verified.currency === attempt.currency
      && Number.isFinite(verified.amount)
      && Math.abs(verified.amount - Number(attempt.amount)) <= 0.001) {
      const { data: finalized, error } = await admin.rpc("finalize_payment_attempt", {
        p_provider: attempt.provider,
        p_provider_reference: attempt.provider_reference,
        p_provider_transaction_id: verified.transactionId,
        p_amount: verified.amount,
        p_currency: verified.currency,
      });

      if (!error && finalized) {
        try { await sendOrderEmail(orderId, "payment_received"); } catch { /* Email failure must not undo a verified payment. */ }
        outcome = "verified";
      } else if (!error) {
        const { data: refreshed } = await admin.from("orders")
          .select("payment_status").eq("id", orderId).maybeSingle();
        outcome = refreshed?.payment_status === "paid" ? "verified" : "not-confirmed";
      }
    } else if (["failed","abandoned","cancelled","canceled","reversed","expired"].includes(verified.status.toLowerCase())) {
      const { data: failed } = await admin.rpc("fail_payment_attempt", {
        p_provider: attempt.provider,
        p_provider_reference: attempt.provider_reference,
      });
      if (failed) {
        outcome = "failed";
      } else {
        const { data: refreshed } = await admin.from("orders")
          .select("payment_status").eq("id", orderId).maybeSingle();
        outcome = refreshed?.payment_status === "paid" ? "verified" : "not-confirmed";
      }
    } else {
      outcome = "not-confirmed";
    }
  } catch (error) {
    // A Paystack 404 from the verify endpoint means this reference was not
    // created there, so the customer can safely start a fresh attempt. Other
    // errors remain pending because the provider may still have processed it.
    const paystackReferenceMissing = attempt.provider === "paystack"
      && error instanceof PaymentProviderError
      && (error.statusCode === 404 || /transaction reference not found|reference not found/i.test(error.message));
    if (paystackReferenceMissing) {
      const { data: failed } = await admin.rpc("fail_payment_attempt", {
        p_provider: attempt.provider,
        p_provider_reference: attempt.provider_reference,
      });
      if (failed) outcome = "failed";
      else {
        const { data: refreshed } = await admin.from("orders")
          .select("payment_status").eq("id", orderId).maybeSingle();
        outcome = refreshed?.payment_status === "paid" ? "verified" : "not-confirmed";
      }
    } else {
      const detail = error instanceof Error ? error.message : "Unknown verification error";
      console.error("[payment-verify] provider verification failed", {
        provider: attempt.provider,
        reference: attempt.provider_reference,
        errorName: error instanceof Error ? error.name : "UnknownError",
        message: detail.slice(0, 220),
      });
      outcome = "check-pending";
      redirect("/account/orders?payment=check-pending&reason=" + encodeURIComponent(detail.slice(0, 160)));
    }
  }

  redirect(`/account/orders?payment=${outcome}`);
}
