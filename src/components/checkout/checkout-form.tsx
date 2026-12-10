"use client";

import { useActionState } from "react";
import { useCart } from "@/components/cart/cart-provider";
import { placeOrder, type CheckoutState } from "@/app/checkout/actions";

const initialState: CheckoutState = {};
const states = ["Abia","Adamawa","Akwa Ibom","Anambra","Bauchi","Bayelsa","Benue","Borno","Cross River","Delta","Ebonyi","Edo","Ekiti","Enugu","Federal Capital Territory","Gombe","Imo","Jigawa","Kaduna","Kano","Katsina","Kebbi","Kogi","Kwara","Lagos","Nasarawa","Niger","Ogun","Ondo","Osun","Oyo","Plateau","Rivers","Sokoto","Taraba","Yobe","Zamfara"];

export function CheckoutForm({ defaults, paymentAvailable }: { defaults: { name: string; email: string; phone: string }; paymentAvailable: boolean }) {
  const { items, ready } = useCart();
  const [state, action, pending] = useActionState(placeOrder, initialState);

  return (
    <form action={action} className="checkout-form" aria-label="Delivery and order details">
      <input type="hidden" name="items" value={JSON.stringify(items.map(({ productId, quantity }) => ({ productId, quantity })))} />
      <div className="checkout-fields">
        <label>Full name<input name="customerName" autoComplete="name" defaultValue={defaults.name} required minLength={2} maxLength={120} /></label>
        <label>Email address<input name="customerEmail" type="email" autoComplete="email" defaultValue={defaults.email} required maxLength={254} /></label>
        <label>Phone number<input name="customerPhone" type="tel" autoComplete="tel" defaultValue={defaults.phone} required minLength={7} maxLength={30} /></label>
        <label className="checkout-full">Delivery address<textarea name="deliveryAddress" autoComplete="street-address" required minLength={8} maxLength={500} rows={3} /></label>
        <label>City<input name="deliveryCity" autoComplete="address-level2" required minLength={2} maxLength={100} /></label>
        <label>State<select name="deliveryState" autoComplete="address-level1" required defaultValue=""><option value="" disabled>Select state</option>{states.map((item) => <option value={item} key={item}>{item}</option>)}</select></label>
        <label>Postal code (optional)<input name="deliveryPostalCode" autoComplete="postal-code" maxLength={20} /></label>
        <label className="checkout-full">Delivery notes (optional)<textarea name="deliveryNotes" rows={2} maxLength={1000} placeholder="Landmark, preferred delivery time, or other instructions" /></label>
      </div>
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      {!paymentAvailable && <p className="form-error" role="alert">Online payment is not configured right now. Please contact CCTV Care before placing an order.</p>}
      {!ready && <p className="note" role="status" aria-live="polite">Restoring your saved cart…</p>}
      {pending && <p className="note" role="status" aria-live="polite">Checking delivery availability and calculating your order total…</p>}
      <p className="note">Your delivery fee is calculated automatically from the configured delivery zone. You will see the full order total before choosing a payment method.</p>
      <button className="button" type="submit" disabled={!ready || pending || items.length === 0 || !paymentAvailable} aria-busy={pending}>{!ready ? "Loading cart…" : pending ? "Calculating total…" : !paymentAvailable ? "Payment unavailable" : "Continue to payment"}</button>
    </form>
  );
}
