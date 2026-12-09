import { NextRequest, NextResponse } from "next/server";
import { asRecord, verifyMonnifyWebhook, verifyProviderPayment } from "@/lib/payments/providers";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  if (!verifyMonnifyWebhook(rawBody, request.headers)) {
    return NextResponse.json({ received: false }, { status: 401 });
  }

  let payload: Record<string, unknown>;
  try { payload = asRecord(JSON.parse(rawBody)); }
  catch { return NextResponse.json({ received: false }, { status: 400 }); }
  const eventData = asRecord(payload.eventData);
  const reference = eventData.paymentReference;
  if (payload.eventType !== "SUCCESSFUL_TRANSACTION" || typeof reference !== "string") {
    return NextResponse.json({ received: true });
  }

  try {
    const admin = createAdminClient();
    const { data: attempt } = await admin.from("payment_attempts")
      .select("provider_reference,amount,currency")
      .eq("provider", "monnify").eq("provider_reference", reference).maybeSingle();
    if (!attempt) return NextResponse.json({ received: true });

    const verified = await verifyProviderPayment("monnify", reference);
    if (verified.success && verified.currency === attempt.currency
      && Math.abs(verified.amount - Number(attempt.amount)) <= 0.001) {
      await admin.rpc("finalize_payment_attempt", {
        p_provider: "monnify",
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
