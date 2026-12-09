import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyFlutterwaveWebhook, verifyProviderPayment } from "@/lib/payments/providers";

export async function POST(request: NextRequest) {
  if (!verifyFlutterwaveWebhook(request.headers)) {
    return NextResponse.json({ received: false }, { status: 401 });
  }

  const payload = await request.json().catch(() => null);
  const transactionId = payload?.data?.id;
  const reference = payload?.data?.tx_ref;
  if (payload?.event !== "charge.completed" || !transactionId || !reference) {
    return NextResponse.json({ received: true });
  }

  try {
    const admin = createAdminClient();
    const { data: attempt } = await admin.from("payment_attempts")
      .select("provider_reference,amount,currency")
      .eq("provider", "flutterwave").eq("provider_reference", String(reference)).maybeSingle();
    if (!attempt) return NextResponse.json({ received: true });

    const verified = await verifyProviderPayment("flutterwave", String(reference), String(transactionId));
    if (verified.success && verified.currency === attempt.currency
      && Math.abs(verified.amount - Number(attempt.amount)) <= 0.001) {
      await admin.rpc("finalize_payment_attempt", {
        p_provider: "flutterwave",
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
