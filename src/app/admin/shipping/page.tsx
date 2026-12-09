import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { deleteDeliveryRate, saveDeliveryRate } from "./actions";

export const metadata = { title: "Delivery rates | CCTV Care Admin" };

export default async function AdminShippingPage() {
  await requireAdmin();
  const admin = createAdminClient();
  const { data: rates, error } = await admin.from("delivery_rates")
    .select("id,state,city,fee,currency,is_active,updated_at")
    .order("state", { ascending: true }).order("city", { ascending: true });

  return (
    <section className="section"><div className="container">
      <div className="heading"><span className="eyebrow">Store settings</span><h1>Delivery rates</h1><p>Set delivery prices once by state or by a specific city. Customers are charged automatically at checkout; no per-order admin quote is needed.</p></div>
      <article className="card shipping-rate-editor">
        <h2>Add a delivery zone</h2>
        <form action={saveDeliveryRate} className="admin-order-status-form">
          <label>State<input name="state" required minLength={2} maxLength={100} placeholder="Oyo" /></label>
          <label>City (optional)<input name="city" maxLength={100} placeholder="Ibadan — leave blank for the whole state" /></label>
          <label>Delivery fee (NGN)<input name="fee" type="number" min="0" max="9999999999.99" step="0.01" required placeholder="Enter your actual rate" /></label>
          <label className="shipping-active"><input type="checkbox" name="isActive" defaultChecked /> Active</label>
          <button className="button" type="submit">Save delivery zone</button>
        </form>
      </article>
      <div className="orders-list">
        {error ? <p className="form-error">Could not load delivery rates.</p> : !rates?.length ? <p className="note">No delivery rates configured yet. Add your real delivery charges before customers can check out.</p> :
          rates.map((rate) => (
            <article className="order-card" key={rate.id}>
              <form action={saveDeliveryRate} className="admin-order-status-form shipping-rate-row">
                <input type="hidden" name="id" value={rate.id} />
                <label>State<input name="state" defaultValue={rate.state} required minLength={2} maxLength={100} /></label>
                <label>City<input name="city" defaultValue={rate.city || ""} maxLength={100} placeholder="All cities" /></label>
                <label>Fee (NGN)<input name="fee" type="number" min="0" step="0.01" defaultValue={Number(rate.fee)} required /></label>
                <label className="shipping-active"><input type="checkbox" name="isActive" defaultChecked={rate.is_active} /> Active</label>
                <button className="button outline" type="submit">Update</button>
              </form>
              <form action={deleteDeliveryRate}><input type="hidden" name="id" value={rate.id} /><button className="text-link" type="submit">Delete zone</button></form>
            </article>
          ))}
      </div>
    </div></section>
  );
}
