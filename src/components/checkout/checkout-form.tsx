"use client";

import { useActionState } from "react";
import { useCart } from "@/components/cart/cart-provider";
import { placeOrder, type CheckoutState } from "@/app/checkout/actions";

const initialState: CheckoutState = {};

export function CheckoutForm({ defaults }: { defaults: { name: string; email: string; phone: string } }) {
  const { items } = useCart();
  const [state, action, pending] = useActionState(placeOrder, initialState);

  return (
    <form action={action} className="checkout-form">
      <input type="hidden" name="items" value={JSON.stringify(items.map(({ productId, quantity }) => ({ productId, quantity })))} />
      <div className="checkout-fields">
        <label>Full name<input name="customerName" autoComplete="name" defaultValue={defaults.name} required minLength={2} maxLength={120} /></label>
        <label>Email address<input name="customerEmail" type="email" autoComplete="email" defaultValue={defaults.email} required maxLength={254} /></label>
        <label>Phone number<input name="customerPhone" type="tel" autoComplete="tel" defaultValue={defaults.phone} required minLength={7} maxLength={30} /></label>
        <label className="checkout-full">Delivery address<textarea name="deliveryAddress" autoComplete="street-address" required minLength={8} maxLength={500} rows={3} /></label>
        <label>City<input name="deliveryCity" autoComplete="address-level2" required minLength={2} maxLength={100} /></label>
        <label>State<input name="deliveryState" autoComplete="address-level1" required minLength={2} maxLength={100} /></label>
        <label>Postal code (optional)<input name="deliveryPostalCode" autoComplete="postal-code" maxLength={20} /></label>
        <label className="checkout-full">Delivery notes (optional)<textarea name="deliveryNotes" rows={2} maxLength={1000} placeholder="Landmark, preferred delivery time, or other instructions" /></label>
      </div>
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      <p className="note">Submitting this form sends your order for review. CCTV Care will confirm delivery cost, availability and payment instructions before payment is collected.</p>
      <button className="button" type="submit" disabled={pending || items.length === 0}>{pending ? "Placing order…" : "Place order request"}</button>
    </form>
  );
}
