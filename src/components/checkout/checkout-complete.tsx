"use client";

import Link from "next/link";
import { useEffect } from "react";
import { CheckCircle2, ClipboardList } from "lucide-react";
import { useCart } from "@/components/cart/cart-provider";

export function CheckoutComplete({ orderNumber }: { orderNumber: string | null }) {
  const { clearCart } = useCart();
  useEffect(() => { clearCart(); }, [clearCart]);

  return (
    <section className="section">
      <div className="container cart-empty checkout-complete">
        <CheckCircle2 size={48} />
        <span className="eyebrow">Order request received</span>
        <h1>Thank you for your order</h1>
        <p>Your order request has been saved. CCTV Care will review product availability and confirm delivery charges and payment instructions with you.</p>
        {orderNumber && <p className="order-reference">Order reference: <strong>{orderNumber}</strong></p>}
        <div className="checkout-complete-actions">
          <Link className="button" href="/account/orders"><ClipboardList size={16} /> View my orders</Link>
          <Link className="text-link" href="/products">Continue shopping</Link>
        </div>
      </div>
    </section>
  );
}
