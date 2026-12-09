"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ShoppingCart } from "lucide-react";
import { useCart } from "@/components/cart/cart-provider";

type Props = {
  product: { id: string; slug: string; name: string; price: number | null; currency: string; imageUrl: string | null };
  compact?: boolean;
};

export function AddToCartButton({ product, compact = false }: Props) {
  const { addItem } = useCart();
  const [added, setAdded] = useState(false);

  if (product.price === null) return null;

  function add() {
    addItem({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      price: product.price as number,
      currency: product.currency,
      imageUrl: product.imageUrl,
    });
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1600);
  }

  return (
    <button type="button" className={compact ? "button cart-add-button cart-add-compact" : "button cart-add-button"} onClick={add}>
      {added ? <Check size={16} /> : <ShoppingCart size={16} />}
      {added ? "Added to cart" : "Add to cart"}
    </button>
  );
}

export function CartIndicator() {
  const { itemCount, ready } = useCart();
  return (
    <Link className="cart-indicator" href="/cart" aria-label={`Shopping cart, ${itemCount} items`}>
      <ShoppingCart size={17} />
      <span>Cart</span>
      <b>{ready ? itemCount : "…"}</b>
    </Link>
  );
}
