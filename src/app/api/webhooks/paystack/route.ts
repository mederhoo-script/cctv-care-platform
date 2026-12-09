import { NextRequest, NextResponse } from "next/server";
import { asRecord, verifyPaystackWebhook, verifyProviderPayment } from "@/lib/payments/providers";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendOrderEmail } from "@/lib/notifications/order-email";

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  if (!(await verifyPaystackWebhook(rawBody, request.headers))) {
    return NextResponse.json({ received: false }, { status: 401 });
  }

  let payload: Record<string, unknown>;
  try { payload = asRecord(JSON.parse(rawBody)); }
  catch { return NextResponse.json({ received: false }, { status: 400 }); }
  const data = asRecord(payload.data);
  const reference = data.reference;
  if (payload.event !== "charge.success" || typeof reference !== "string") {
    return NextResponse.json({ received: true });
  }

  try {
    const admin = createAdminClient();
    const { data: attempt } = await admin.from("payment_attempts")
      .select("provider_reference,amount,currency")
      .eq("provider", "paystack").eq("provider_reference", reference).maybeSingle();
    if (!attempt) return NextResponse.json({ received: true });

    const verified = await verifyProviderPayment("paystack", reference);
    if (verified.success && verified.currency === attempt.currency
      && Math.abs(verified.amount - Number(attempt.amount)) <= 0.001) {
      const { data: finalized, error: finalizeError } = await admin.rpc("finalize_payment_attempt", {
        p_provider: "paystack",
        p_provider_reference: reference,
        p_provider_transaction_id: verified.transactionId,
        p_amount: verified.amount,
        p_currency: verified.currency,
      });
      if (!finalizeError && finalized) {
        const { data: linked } = await admin.from("payment_attempts").select("order_id").eq("provider", "paystack").eq("provider_reference", reference).maybeSingle();
        if (linked?.order_id) await sendOrderEmail(linked.order_id, "payment_received");
      }
    }
    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ received: false }, { status: 500 });
  }
}
