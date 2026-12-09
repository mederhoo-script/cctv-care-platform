import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendOrderEmail } from "@/lib/notifications/order-email";
import { verifyProviderPayment, type PaymentProvider } from "@/lib/payments/providers";

const allowed = ["paystack", "flutterwave", "monnify"] as const;
const failedStatuses = new Set(["failed", "abandoned", "cancelled", "canceled", "reversed", "expired"]);

async function notifyPaymentReceived(orderId: string) {
  try { await sendOrderEmail(orderId, "payment_received"); }
  catch (error) { console.error("Payment verified, but receipt email could not be queued:", error); }
}

export async function GET(request: NextRequest, context: { params: Promise<{ provider: string }> }) {
  const { provider: rawProvider } = await context.params;
  if (!allowed.includes(rawProvider as PaymentProvider)) {
    return NextResponse.redirect(new URL("/account/orders?payment=provider", request.url));
  }
  const provider = rawProvider as PaymentProvider;
  const params = request.nextUrl.searchParams;
  const reference = provider === "paystack"
    ? params.get("reference") || ""
    : provider === "flutterwave"
      ? params.get("tx_ref") || ""
      : params.get("paymentReference") || params.get("payment_reference") || "";

  const transactionId = provider === "flutterwave" ? params.get("transaction_id") || undefined : undefined;
  if (!reference) return NextResponse.redirect(new URL("/account/orders?payment=unverified", request.url));

  try {
    const admin = createAdminClient();
    const { data: attempt } = await admin.from("payment_attempts")
      .select("provider,provider_reference,amount,currency,order_id")
      .eq("provider", provider).eq("provider_reference", reference).maybeSingle();

    if (!attempt) return NextResponse.redirect(new URL("/account/orders?payment=unmatched", request.url));

    const verified = await verifyProviderPayment(provider, reference, transactionId);
    if (verified.success && verified.reference === reference
      && verified.currency === attempt.currency
      && Number.isFinite(verified.amount) && Math.abs(verified.amount - Number(attempt.amount)) <= 0.001) {
      const { data: finalized } = await admin.rpc("finalize_payment_attempt", {
        p_provider: provider,
        p_provider_reference: reference,
        p_provider_transaction_id: verified.transactionId,
        p_amount: verified.amount,
        p_currency: verified.currency,
      });
      if (finalized) {
        await notifyPaymentReceived(attempt.order_id);
        return NextResponse.redirect(new URL("/account/orders?payment=verified", request.url));
      }
      const { data: order } = await admin.from("orders").select("payment_status").eq("id", attempt.order_id).maybeSingle();
      if (order?.payment_status === "paid") {
        await notifyPaymentReceived(attempt.order_id);
        return NextResponse.redirect(new URL("/account/orders?payment=verified", request.url));
      }
      return NextResponse.redirect(new URL("/account/orders?payment=not-confirmed", request.url));
    }

    if (failedStatuses.has(verified.status.toLowerCase())) {
      const { data: failed } = await admin.rpc("fail_payment_attempt", {
        p_provider: provider,
        p_provider_reference: reference,
      });
      if (!failed) {
        const { data: currentOrder } = await admin.from("orders")
          .select("payment_status").eq("id", attempt.order_id).maybeSingle();
        if (currentOrder?.payment_status === "paid") {
          await notifyPaymentReceived(attempt.order_id);
          return NextResponse.redirect(new URL("/account/orders?payment=verified", request.url));
        }
      }
      return NextResponse.redirect(new URL("/account/orders?payment=failed", request.url));
    }

    return NextResponse.redirect(new URL("/account/orders?payment=check-pending", request.url));
  } catch {
    return NextResponse.redirect(new URL("/account/orders?payment=check-pending", request.url));
  }
}
