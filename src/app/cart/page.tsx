"use client";

import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useCart } from "@/components/cart/cart-provider";

function money(value: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-NG", { style: "currency", currency, maximumFractionDigits: 2 }).format(value);
  } catch {
    return `${currency} ${value.toLocaleString("en-NG")}`;
  }
}

export default function CartPage() {
  const { items, ready, setQuantity, removeItem, subtotal, itemCount } = useCart();

  if (!ready) return <section className="section"><div className="container"><p>Loading your cart…</p></div></section>;

  if (!items.length) {
    return (
      <section className="section">
        <div className="container cart-empty">
          <ShoppingBag size={42} />
          <h1>Your cart is empty</h1>
          <p>Browse the catalogue and add equipment you would like to purchase.</p>
          <Link className="button" href="/products">Browse products</Link>
        </div>
      </section>
    );
  }

  const currency = items[0].currency;
  const mixedCurrencies = items.some((item) => item.currency !== currency);

  return (
    <section className="section">
      <div className="container">
        <div className="heading">
          <span className="eyebrow">Your selection</span>
          <h1>Shopping cart</h1>
          <p>{itemCount} {itemCount === 1 ? "item" : "items"} in your cart. You can update quantities or remove products below.</p>
        </div>
        <div className="cart-layout">
          <div className="cart-items">
            {items.map((item) => (
              <article className="cart-item" key={item.productId}>
                {item.imageUrl
                  ? <div className="cart-item-image" style={{ backgroundImage: `url("${item.imageUrl}")` }} role="img" aria-label={item.name} />
                  : <div className="cart-item-image cart-item-placeholder"><ShoppingBag size={26} /></div>}
                <div className="cart-item-info">
                  <h2><Link href={`/products/${item.slug}`}>{item.name}</Link></h2>
                  <p>{money(item.price, item.currency)} each</p>
                  <div className="cart-item-actions">
                    <div className="quantity-control" aria-label={`Quantity for ${item.name}`}>
                      <button type="button" aria-label={`Decrease ${item.name} quantity`} onClick={() => setQuantity(item.productId, item.quantity - 1)}><Minus size={14} /></button>
                      <span aria-live="polite" aria-atomic="true">{item.quantity}</span>
                      <button type="button" aria-label={`Increase ${item.name} quantity`} disabled={item.quantity >= 99} onClick={() => setQuantity(item.productId, item.quantity + 1)}><Plus size={14} /></button>
                    </div>
                    <button type="button" className="cart-remove" onClick={() => removeItem(item.productId)}><Trash2 size={14} /> Remove</button>
                  </div>
                </div>
                <strong className="cart-line-total">{money(item.price * item.quantity, item.currency)}</strong>
              </article>
            ))}
          </div>
          <aside className="cart-summary">
            <h2>Order summary</h2>
            <div><span>Items</span><strong>{itemCount}</strong></div>
            {mixedCurrencies ? (
              <p className="cart-warning">Your cart contains different currencies. Please contact CCTV Care to confirm pricing before checkout.</p>
            ) : (
              <div className="cart-subtotal"><span>Subtotal</span><strong>{money(subtotal, currency)}</strong></div>
            )}
            <p className="note">Delivery charges and final availability will be confirmed during checkout.</p>
            {mixedCurrencies ? <span className="button cart-checkout-button cart-checkout-disabled" aria-disabled="true">Checkout unavailable for mixed currencies</span> : <Link className="button cart-checkout-button" href="/checkout">Continue to checkout</Link>}
            <Link className="text-link" href="/products">Continue shopping</Link>
          </aside>
        </div>
      </div>
    </section>
  );
}
