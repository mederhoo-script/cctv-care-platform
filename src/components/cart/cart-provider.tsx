"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type CartItem = {
  productId: string;
  slug: string;
  name: string;
  price: number;
  currency: string;
  imageUrl: string | null;
  quantity: number;
};

type CartContextValue = {
  items: CartItem[];
  ready: boolean;
  addItem: (item: Omit<CartItem, "quantity">) => void;
  setQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
  itemCount: number;
  subtotal: number;
};

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "cctv-care-cart";

function isCartItem(value: unknown): value is CartItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return typeof item.productId === "string"
    && typeof item.slug === "string"
    && typeof item.name === "string"
    && typeof item.price === "number" && Number.isFinite(item.price) && item.price >= 0
    && typeof item.currency === "string"
    && (typeof item.imageUrl === "string" || item.imageUrl === null)
    && typeof item.quantity === "number" && Number.isInteger(item.quantity) && item.quantity > 0 && item.quantity <= 99;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Defer restoration until after the effect commits. This keeps the initial
    // server/client render identical and avoids a synchronous effect update.
    const restoreTimer = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed: unknown = JSON.parse(raw);
          setItems(Array.isArray(parsed) ? parsed.filter(isCartItem) : []);
        }
      } catch {
        try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* Storage may be disabled by the browser. */ }
      } finally {
        setReady(true);
      }
    }, 0);

    return () => window.clearTimeout(restoreTimer);
  }, []);

  useEffect(() => {
    if (ready) { try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch { /* Keep cart usable for this session if storage is unavailable. */ } }
  }, [items, ready]);

  const addItem = useCallback((item: Omit<CartItem, "quantity">) => {
    setItems((current) => {
      const existing = current.find((entry) => entry.productId === item.productId);
      if (existing) return current.map((entry) => entry.productId === item.productId
        ? { ...entry, name: item.name, price: item.price, currency: item.currency, imageUrl: item.imageUrl, quantity: Math.min(99, entry.quantity + 1) }
        : entry);
      return [...current, { ...item, quantity: 1 }];
    });
  }, []);

  const setQuantity = useCallback((productId: string, quantity: number) => {
    if (!Number.isInteger(quantity)) return;
    if (quantity <= 0) {
      setItems((current) => current.filter((item) => item.productId !== productId));
      return;
    }
    setItems((current) => current.map((item) => item.productId === productId ? { ...item, quantity: Math.min(99, quantity) } : item));
  }, []);

  const removeItem = useCallback((productId: string) => setItems((current) => current.filter((item) => item.productId !== productId)), []);
  const clearCart = useCallback(() => setItems([]), []);

  const value = useMemo(() => ({
    items, ready, addItem, setQuantity, removeItem, clearCart,
    itemCount: items.reduce((total, item) => total + item.quantity, 0),
    subtotal: items.reduce((total, item) => total + item.price * item.quantity, 0),
  }), [items, ready, addItem, setQuantity, removeItem, clearCart]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used inside CartProvider");
  return context;
}
