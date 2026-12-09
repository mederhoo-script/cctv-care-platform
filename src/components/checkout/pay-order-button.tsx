"use client";

import { useState } from "react";
import { startOrderPayment } from "@/app/account/orders/payment-actions";
import type { PaymentProvider } from "@/lib/payments/providers";

const names: Record<PaymentProvider, string> = {
  paystack: "Paystack",
  flutterwave: "Flutterwave",
  monnify: "Monnify",
};

export function PayOrderButton({
  orderId,
  providers,
  defaultProvider,
}: {
  orderId: string;
  providers: PaymentProvider[];
  defaultProvider: PaymentProvider;
}) {
  const [provider, setProvider] = useState<PaymentProvider>(
    providers.includes(defaultProvider) ? defaultProvider : providers[0] || "paystack",
  );

  if (!providers.length) {
    return <p className="note">Online payment is temporarily unavailable. Please contact CCTV Care for assistance.</p>;
  }

  return (
    <form action={startOrderPayment} className="pay-order-form">
      <input type="hidden" name="orderId" value={orderId} />
      <label>
        Payment method
        <select name="provider" value={provider} onChange={(event) => setProvider(event.target.value as PaymentProvider)}>
          {providers.map((item) => <option value={item} key={item}>{names[item]}{item === defaultProvider ? " (default)" : ""}</option>)}
        </select>
      </label>
      <button className="button" type="submit">Continue to secure payment</button>
    </form>
  );
}
