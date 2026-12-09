import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyPaystackWebhook, verifyProviderPayment } from "@/lib/payments/providers";

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  if (!verifyPaystackWebhook(rawBody, request.headers)) {
    return NextResponse.json({ received: false }, { status: 401 });
  }

  let payload: any;
  try { payload = JSON.parse(rawBody); } catch { return NextResponse.json({ received: false }, { status: 400 }); }
  if (payload?.event !== "charge.success" || !payload.data?.reference) {
    return NextResponse.json({ received: true });
  }

  try {
    const admin = createAdminClient();
    const reference = String(payload.data.reference);
    const { data: attempt } = await admin.from("payment_attempts")
      .select("provider_reference,amount,currency")
      .eq("provider", "paystack").eq("provider_reference", reference).maybeSingle();
    if (!attempt) return NextResponse.json({ received: true });

    const verified = await verifyProviderPayment("paystack", reference);
    if (verified.success && verified.currency === attempt.currency
      && Math.abs(verified.amount - Number(attempt.amount)) <= 0.001) {
      await admin.rpc("finalize_payment_attempt", {
        p_provider: "paystack",
        p_provider_reference: reference,
        p_provider_transaction_id: verified.transactionId,
        p_amount: verified.amount,
        p_currency: verified.currency,
      });
    }
    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ received: false }, { status: 500 });
  }
}
