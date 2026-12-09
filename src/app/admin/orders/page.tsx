import { requireAdmin } from "@/lib/auth";
import { updateDeliveryFee, updateOrderStatus } from "./actions";

export const metadata = { title: "Orders | CCTV Care Admin" };

const statuses = ["pending_review","confirmed","processing","ready_for_dispatch","dispatched","delivered","cancelled"];

function money(value: number, currency: string) {
  try { return new Intl.NumberFormat("en-NG", { style: "currency", currency, maximumFractionDigits: 2 }).format(value); }
  catch { return `${currency} ${value.toLocaleString("en-NG")}`; }
}

function label(value: string) {
  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default async function AdminOrdersPage() {
  const { db } = await requireAdmin();
  const { data: orders, error } = await db.from("orders")
    .select("id,order_number,customer_name,customer_email,customer_phone,delivery_address,delivery_city,delivery_state,delivery_notes,status,payment_status,currency,subtotal,delivery_fee,total,created_at,order_items(product_name,quantity,unit_price,line_total)")
    .order("created_at", { ascending: false }).limit(100);

  return (
    <section className="section">
      <div className="container">
        <div className="heading"><span className="eyebrow">Admin workspace</span><h1>Customer orders</h1><p>Review new orders, delivery details and update fulfilment status.</p></div>
        {error ? <p className="form-error">Could not load orders. Check the database migration and try again.</p>
          : !orders?.length ? <div className="card"><p>No customer orders have been placed yet.</p></div>
          : <div className="orders-list">
            {orders.map((order) => (
              <article className="order-card" key={order.id}>
                <div className="order-card-header">
                  <div><span className="eyebrow">{order.order_number}</span><h2>{order.customer_name}</h2><p>{order.customer_email} · {order.customer_phone}</p><p>{new Date(order.created_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</p></div>
                  <span className="order-status">{label(order.status)}</span>
                </div>
                <div className="admin-order-address"><strong>Delivery address</strong><p>{order.delivery_address}, {order.delivery_city}, {order.delivery_state}</p>{order.delivery_notes && <p>Notes: {order.delivery_notes}</p>}</div>
                <div className="order-items-list">
                  {(order.order_items || []).map((item, index) => <div className="order-line" key={index}><span>{item.product_name} × {item.quantity}</span><strong>{money(Number(item.line_total), order.currency)}</strong></div>)}
                </div>
                <div className="order-card-footer"><span>Payment: {label(order.payment_status)}</span><strong>{money(Number(order.subtotal), order.currency)} <small>· subtotal</small></strong></div>\n                {order.delivery_fee === null ? <p className="note">Delivery fee has not been confirmed.</p> : <div className="order-card-footer"><span>Delivery: {money(Number(order.delivery_fee), order.currency)}</span><strong>Order total: {money(Number(order.total), order.currency)}</strong></div>}\n                {order.payment_status === "not_started" && <form action={updateDeliveryFee} className="admin-order-status-form"><input type="hidden" name="orderId" value={order.id} /><label>Delivery fee ({order.currency})<input name="deliveryFee" type="number" min="0" max="9999999999.99" step="0.01" defaultValue={order.delivery_fee === null ? "" : Number(order.delivery_fee)} required /></label><button className="button outline" type="submit">Save delivery quote</button></form>}
                <form action={updateOrderStatus} className="admin-order-status-form">
                  <input type="hidden" name="orderId" value={order.id} />
                  <label>Update order status<select name="status" defaultValue={order.status}>{statuses.map((status) => <option key={status} value={status}>{label(status)}</option>)}</select></label>
                  <button className="button" type="submit">Save status</button>
                </form>
              </article>
            ))}
          </div>}
      </div>
    </section>
  );
}
