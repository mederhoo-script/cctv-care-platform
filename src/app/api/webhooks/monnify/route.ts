import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyMonnifyWebhook, verifyProviderPayment } from "@/lib/payments/providers";

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  if (!verifyMonnifyWebhook(rawBody, request.headers)) {
    return NextResponse.json({ received: false }, { status: 401 });
  }

  let payload: any;
  try { payload = JSON.parse(rawBody); } catch { return NextResponse.json({ received: false }, { status: 400 }); }
  const reference = payload?.eventData?.paymentReference;
  if (payload?.eventType !== "SUCCESSFUL_TRANSACTION" || !reference) {
    return NextResponse.json({ received: true });
  }

  try {
    const admin = createAdminClient();
    const { data: attempt } = await admin.from("payment_attempts")
      .select("provider_reference,amount,currency")
      .eq("provider", "monnify").eq("provider_reference", String(reference)).maybeSingle();
    if (!attempt) return NextResponse.json({ received: true });

    const verified = await verifyProviderPayment("monnify", String(reference));
    if (verified.success && verified.currency === attempt.currency
      && Math.abs(verified.amount - Number(attempt.amount)) <= 0.001) {
      await admin.rpc("finalize_payment_attempt", {
        p_provider: "monnify",
        p_provider_reference: String(reference),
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
