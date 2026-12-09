"use client";

import Link from "next/link";
import { useEffect } from "react";
import { CheckCircle2, ClipboardList } from "lucide-react";
import { useCart } from "@/components/cart/cart-provider";
import { PayOrderButton } from "@/components/checkout/pay-order-button";

type Provider = "paystack" | "flutterwave" | "monnify";
type Order = {
  id: string;
  order_number: string;
  status: string;
  payment_status: string;
  currency: string;
  subtotal: number;
  delivery_fee: number;
  total: number;
};

function money(value: number, currency: string) {
  return new Intl.NumberFormat("en-NG", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(value));
}

export function CheckoutComplete({
  order,
  providers,
  defaultProvider,
}: {
  order: Order;
  providers: Provider[];
  defaultProvider: Provider;
}) {
  const { clearCart, ready } = useCart();
  useEffect(() => {
    if (!ready) return;
    const marker = `cctv-care-cart-cleared:${order.id}`;
    try {
      if (window.localStorage.getItem(marker) === "1") return;
      clearCart();
      window.localStorage.setItem(marker, "1");
    } catch {
      clearCart();
    }
  }, [clearCart, order.id, ready]);

  return (
    <section className="section">
      <div className="container cart-empty checkout-complete">
        <CheckCircle2 size={48} />
        <span className="eyebrow">Order created</span>
        <h1>Your order is ready for payment</h1>
        <p>Your delivery fee has been calculated automatically. Review the full amount below and continue to secure payment.</p>
        <p className="order-reference">Order reference: <strong>{order.order_number}</strong></p>
        <div className="checkout-total-summary">
          <div><span>Items subtotal</span><strong>{money(order.subtotal, order.currency)}</strong></div>
          <div><span>Delivery fee</span><strong>{money(order.delivery_fee, order.currency)}</strong></div>
          <div><span>Total payable</span><strong>{money(order.total, order.currency)}</strong></div>
        </div>
        {order.payment_status === "paid"
          ? <p className="form-success">Payment received and verified. Your order is now recorded as paid.</p>
          : <PayOrderButton orderId={order.id} providers={providers} defaultProvider={defaultProvider} />}
        <div className="checkout-complete-actions">
          <Link className="button outline" href="/account/orders"><ClipboardList size={16} /> View my orders</Link>
          <Link className="text-link" href="/products">Continue shopping</Link>
        </div>
      </div>
    </section>
  );
}
