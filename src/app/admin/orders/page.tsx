import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { retryOrderEmail, updateOrderStatus, updateOrderTracking } from "./actions";

export const metadata = { title: "Orders | CCTV Care Admin" };
const nextStatuses: Record<string, string[]> = {
  confirmed: ["processing", "ready_for_dispatch", "dispatched", "delivered"],
  processing: ["ready_for_dispatch", "dispatched", "delivered"],
  ready_for_dispatch: ["dispatched", "delivered"],
  dispatched: ["delivered"],
};
function money(value: number, currency: string) {
  try { return new Intl.NumberFormat("en-NG", { style: "currency", currency, maximumFractionDigits: 2 }).format(value); }
  catch { return `${currency} ${value.toLocaleString("en-NG")}`; }
}
function label(value: string) { return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()); }

export default async function AdminOrdersPage() {
  const { db } = await requireAdmin();
  const { data: orders, error } = await db.from("orders")
    .select("id,order_number,customer_name,customer_email,customer_phone,delivery_address,delivery_city,delivery_state,delivery_notes,status,payment_status,currency,subtotal,delivery_fee,total,shipping_carrier,tracking_number,tracking_url,fulfillment_notes,created_at,order_items(product_name,quantity,unit_price,line_total)")
    .order("created_at", { ascending: false }).limit(100);

  const admin = createAdminClient();
  const orderIds = (orders || []).map((order) => order.id);
  const { data: notifications } = orderIds.length
    ? await admin.from("order_email_notifications").select("order_id,event,status,error_message").in("order_id", orderIds)
    : { data: [] };
  const { data: shipments } = orderIds.length
    ? await admin.from("shipping_shipments")
        .select("order_id,status,estimated_delivery_at,waybill_number,tracking_url")
        .in("order_id", orderIds)
    : { data: [] };
  const shipmentByOrder = new Map((shipments || []).map((shipment) => [shipment.order_id, shipment]));
  const failedByOrder = new Map<string, { event: string; status: string; error_message: string | null }[]>();
  for (const notification of notifications || []) {
    if (notification.status !== "failed") continue;
    const existing = failedByOrder.get(notification.order_id) || [];
    existing.push(notification);
    failedByOrder.set(notification.order_id, existing);
  }

  return (
    <section className="section"><div className="container">
      <div className="heading"><span className="eyebrow">Admin workspace</span><h1>Customer orders</h1><p>All paid and unpaid orders appear automatically. Admin action is only needed for fulfilment, dispatch and support.</p></div>
      {error ? <p className="form-error">Orders are temporarily unavailable. Please refresh or try again later.</p>
        : !orders?.length ? <div className="card"><p>No customer orders have been placed yet.</p></div>
        : <div className="orders-list">{orders.map((order) => (
          <article className="order-card" key={order.id}>
            <div className="order-card-header"><div><span className="eyebrow">{order.order_number}</span><h2>{order.customer_name}</h2><p>{order.customer_email} · {order.customer_phone}</p><p>{new Date(order.created_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</p></div><span className="order-status">{label(order.status)}</span></div>
            <div className="admin-order-address"><strong>Delivery address</strong><p>{order.delivery_address}, {order.delivery_city}, {order.delivery_state}</p>{order.delivery_notes && <p>Notes: {order.delivery_notes}</p>}</div>
            <div className="order-items-list">{(order.order_items || []).map((item, index) => <div className="order-line" key={index}><span>{item.product_name} × {item.quantity}</span><strong>{money(Number(item.line_total), order.currency)}</strong></div>)}</div>
            <div className="order-card-footer"><span>Payment: {label(order.payment_status)}</span><strong>Subtotal: {money(Number(order.subtotal), order.currency)}</strong></div>
            <div className="order-card-footer"><span>Delivery: {money(Number(order.delivery_fee), order.currency)}</span><strong>Total: {money(Number(order.total), order.currency)}</strong></div>
            {order.payment_status === "paid" ? <p className="form-success">Payment verified automatically.</p> : <p className="note">Payment has not been completed. No manual approval or payment marking is available here.</p>}
            {(failedByOrder.get(order.id) || []).map((notification) => <div className="note" key={notification.event}><p>Email notification failed: {label(notification.event)}. {notification.error_message || "No provider error was recorded."}</p><form action={retryOrderEmail}><input type="hidden" name="orderId" value={order.id} /><input type="hidden" name="event" value={notification.event} /><button className="button outline" type="submit">Retry email</button></form></div>)}
            {order.payment_status === "paid" && (() => {
              const shipment = shipmentByOrder.get(order.id);
              const shipmentStatuses = ["pending","booked","picked_up","in_transit","out_for_delivery","delivered","exception","failed","cancelled","returned"];
              return <form action={updateOrderTracking} className="admin-order-status-form shipping-rate-row">
                <input type="hidden" name="orderId" value={order.id} />
                <label>Carrier<input name="carrier" maxLength={100} defaultValue={order.shipping_carrier || ""} placeholder="Courier company" /></label>
                <label>Tracking / waybill number<input name="trackingNumber" maxLength={120} defaultValue={order.tracking_number || shipment?.waybill_number || ""} /></label>
                <label>Tracking URL<input name="trackingUrl" type="url" maxLength={2048} defaultValue={order.tracking_url || shipment?.tracking_url || ""} placeholder="https://" /></label>
                <label>Shipment stage<select name="shipmentStatus" defaultValue={shipment?.status || "pending"}>{shipmentStatuses.map((value) => <option key={value} value={value}>{label(value)}</option>)}</select></label>
                <label>Estimated delivery<input name="estimatedDeliveryAt" type="date" defaultValue={shipment?.estimated_delivery_at ? new Date(shipment.estimated_delivery_at).toISOString().slice(0, 10) : ""} /></label>
                <label>Fulfilment note<input name="fulfillmentNotes" maxLength={1000} defaultValue={order.fulfillment_notes || ""} /></label>
                <button className="button outline" type="submit">Save shipment update</button>
              </form>;
            })()}
            {order.payment_status === "paid" && (nextStatuses[order.status]?.length ? <form action={updateOrderStatus} className="admin-order-status-form"><input type="hidden" name="orderId" value={order.id} /><label>Next fulfilment stage<select name="status" defaultValue={nextStatuses[order.status][0]}>{nextStatuses[order.status].map((status) => <option key={status} value={status}>{label(status)}</option>)}</select></label><button className="button" type="submit">Update fulfilment</button></form> : <p className="form-success">Order fulfilment is complete.</p>)}
            {order.payment_status === "pending" && <p className="note">Payment is still being checked with the provider. Cancellation is disabled until the payment result is known.</p>}
            {order.payment_status !== "paid" && order.payment_status !== "pending" && order.status !== "cancelled" && <form action={updateOrderStatus} className="admin-order-status-form"><input type="hidden" name="orderId" value={order.id} /><input type="hidden" name="status" value="cancelled" /><button className="button outline" type="submit">Cancel unpaid order and release reserved stock</button></form>}
          </article>
        ))}</div>}
    </div></section>
  );
}
