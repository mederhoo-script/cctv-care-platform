import Link from "next/link";
import { ClipboardList, Package } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { availablePaymentProviders, configuredDefaultPaymentProvider } from "@/lib/payments/providers";
import { CheckPaymentButton, PayOrderButton } from "@/components/checkout/pay-order-button";
import { checkOrderPaymentStatus } from "./payment-actions";

export const metadata = { title: "My orders | CCTV Care" };

function money(value: number, currency: string) {
  try { return new Intl.NumberFormat("en-NG", { style: "currency", currency, maximumFractionDigits: 2 }).format(value); }
  catch { return `${currency} ${value.toLocaleString("en-NG")}`; }
}

function label(value: string) {
  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

const paymentMessages: Record<string, string> = {
  verified: "Payment verified. Your order payment has been recorded.",
  "check-pending": "The payment provider did not return a clear response. Do not start another payment yet. Refresh your orders shortly; if the status remains pending, contact CCTV Care with your order reference.",
  "flutterwave-check-pending": "Flutterwave has not supplied a transaction ID for verification yet. Your payment remains pending; do not pay again. The provider callback will update this order when it arrives.",
  "not-confirmed": "The provider has not confirmed this payment yet. Your order has not been marked as paid.",
  unmatched: "We could not match that payment to an order. Please contact CCTV Care.",
  failed: "Payment could not be started. Please try again.",
  unavailable: "That payment option is not configured yet.",
  provider: "That payment provider is not supported. Please choose another option.",
  unverified: "We did not receive a payment reference, so the payment could not be verified.",
  pending: "A payment attempt is already in progress for this order. Continue using the existing checkout or wait for its status to update.",
  currency: "Online checkout is currently available for NGN orders only.",
  "not-ready": "This order is not ready for payment. Check that an active delivery rate was available when the order was placed.",
  "try-again": "We could not create a payment attempt. Please try again.",
  "out-of-stock": "There is no longer enough stock reserved for this order. Please contact CCTV Care before trying payment again.",
  "init-failed": "The payment provider rejected the checkout request. Your order has not been charged. Correct the gateway settings or try another enabled provider.",
};

export default async function MyOrdersPage({ searchParams }: { searchParams: Promise<{ payment?: string; reason?: string }> }) {
  const [{ db }, params] = await Promise.all([requireUser(), searchParams]);
  const { data: orders, error } = await db.from("orders")
    .select("id,order_number,status,payment_status,currency,subtotal,delivery_fee,total,shipping_carrier,tracking_number,tracking_url,fulfillment_notes,created_at,order_items(product_name,quantity,unit_price,line_total)")
    .order("created_at", { ascending: false }).limit(50);
  const orderIds = (orders || []).map((order) => order.id);
  const { data: shipments } = orderIds.length
    ? await db.from("shipping_shipments")
        .select("order_id,provider,waybill_number,status,tracking_url,estimated_delivery_at,booked_at,delivered_at")
        .in("order_id", orderIds)
    : { data: [] };
  const shipmentByOrder = new Map((shipments || []).map((shipment) => [shipment.order_id, shipment]));
  const providers = await availablePaymentProviders();
  const defaultProvider = await configuredDefaultPaymentProvider();

  return (
    <section className="section">
      <div className="container">
        <div className="heading">
          <span className="eyebrow">Your account</span>
          <h1>My orders</h1>
          <p>Track order requests and review the items you have submitted.</p>
        </div>
        {params.payment && paymentMessages[params.payment] && <div className={params.payment === "verified" ? "system-notice notice-success" : params.payment === "init-failed" || params.payment === "failed" ? "system-notice notice-error" : ["check-pending","flutterwave-check-pending","pending","not-confirmed"].includes(params.payment) ? "system-notice notice-warning" : "system-notice notice-info"} role={params.payment === "init-failed" || params.payment === "failed" ? "alert" : "status"}>
          <span className="system-notice-icon" aria-hidden="true">{params.payment === "verified" ? "✓" : params.payment === "init-failed" || params.payment === "failed" ? "!" : ["check-pending","flutterwave-check-pending","pending","not-confirmed"].includes(params.payment) ? "⚠" : "i"}</span>
          <span>{paymentMessages[params.payment]}{["init-failed","check-pending"].includes(params.payment) && params.reason ? ` Provider detail: ${params.reason}` : ""}</span>
        </div>}
        {error ? <p className="form-error">We could not load your orders right now. Please try again later.</p>
          : !orders?.length ? (
            <div className="cart-empty">
              <ClipboardList size={40} />
              <h2>No orders yet</h2>
              <p>Your submitted orders will appear here.</p>
              <Link className="button" href="/products">Browse products</Link>
            </div>
          ) : (
            <div className="orders-list">
              {orders.map((order) => (
                <article className="order-card" key={order.id}>
                  <div className="order-card-header">
                    <div><span className="eyebrow">Order reference</span><h2>{order.order_number}</h2><p>{new Date(order.created_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</p></div>
                    <span className="order-status">{label(order.status)}</span>
                  </div>
                  <div className="order-items-list">
                    {(order.order_items || []).map((item, index) => (
                      <div className="order-line" key={index}>
                        <span><Package size={15} /> {item.product_name} × {item.quantity}</span>
                        <strong>{money(Number(item.line_total), order.currency)}</strong>
                      </div>
                    ))}
                  </div>
                  <div className="order-card-footer">
                    <span>Payment: {label(order.payment_status)}</span>
                    <strong>{money(Number(order.subtotal), order.currency)} <small>· subtotal</small></strong>
                  </div>
                  {order.delivery_fee === null
                    ? <p className="note">Delivery pricing was not available for this older order. Please contact CCTV Care.</p>
                    : <div className="order-card-footer"><span>Delivery: {money(Number(order.delivery_fee), order.currency)}</span><strong>Total: {money(Number(order.total), order.currency)}</strong></div>}
                  {order.payment_status === "pending" && <form action={checkOrderPaymentStatus} className="pay-order-form"><input type="hidden" name="orderId" value={order.id} /><CheckPaymentButton /><small>We will verify directly with your payment provider. This will not start a new charge.</small></form>}
                  {order.payment_status === "paid" ? (() => {
                    const shipment = shipmentByOrder.get(order.id);
                    const shipmentStatus = shipment?.status || "pending";
                    const isDispatched = ["picked_up", "in_transit", "out_for_delivery", "delivered"].includes(shipmentStatus) || ["dispatched", "delivered"].includes(order.status);
                    const isDelivered = shipmentStatus === "delivered" || order.status === "delivered";
                    const isProcessing = ["processing", "ready_for_dispatch", "dispatched", "delivered"].includes(order.status);
                    const steps = [
                      { title: "Order placed", done: true, detail: new Date(order.created_at).toLocaleDateString("en-NG", { dateStyle: "medium" }) },
                      { title: "Payment confirmed", done: true, detail: "Payment verified" },
                      { title: "Preparing order", done: isProcessing, detail: isProcessing ? "Your order is being prepared" : "Awaiting fulfilment update" },
                      { title: "Dispatched", done: isDispatched, detail: isDispatched ? "Your parcel is with the delivery service" : "Tracking appears after dispatch" },
                      { title: "Delivered", done: isDelivered, detail: isDelivered ? "Order delivered" : "Awaiting delivery" },
                    ];
                    return <div className="order-tracking" style={{ marginTop: "1.25rem", padding: "1rem", border: "1px solid #dce4ee", borderRadius: "12px" }}>
                      <strong>Delivery progress</strong>
                      <ol aria-label="Order delivery progress" style={{ display: "grid", gap: ".85rem", listStyle: "none", padding: 0, margin: "1rem 0" }}>
                        {steps.map((step, index) => <li key={step.title} style={{ display: "grid", gridTemplateColumns: "24px minmax(0,1fr)", gap: ".7rem", alignItems: "start" }}>
                          <span aria-hidden="true" style={{ display: "grid", placeItems: "center", width: "22px", height: "22px", borderRadius: "50%", background: step.done ? "#e7f7ed" : "#f1f5f9", color: step.done ? "#187344" : "#64748b", fontSize: "12px", fontWeight: 800 }}>{step.done ? "✓" : index + 1}</span>
                          <span><strong style={{ display: "block", color: "#19304c", fontSize: "13px" }}>{step.title}</strong><small style={{ color: "#64748b" }}>{step.detail}</small></span>
                        </li>)}
                      </ol>
                      {order.shipping_carrier && <p>Carrier: {order.shipping_carrier}</p>}
                      {(order.tracking_number || shipment?.waybill_number) && <p>Tracking / waybill: {order.tracking_number || shipment?.waybill_number}</p>}
                      {shipment && <p>Shipment status: {label(shipmentStatus)}</p>}
                      {["exception", "failed", "cancelled", "returned"].includes(shipmentStatus) && <p className="note" role="status">{shipmentStatus === "exception" ? "The courier reported a delivery exception. CCTV Care is checking the shipment." : shipmentStatus === "failed" ? "The delivery attempt was marked as failed. Please contact CCTV Care for an update." : shipmentStatus === "cancelled" ? "The shipment booking was cancelled. CCTV Care will update you on the next step." : "The shipment is being returned. Please contact CCTV Care for assistance."}</p>}
                      {shipment?.estimated_delivery_at && <p>Estimated delivery: {new Date(shipment.estimated_delivery_at).toLocaleDateString("en-NG", { dateStyle: "medium" })}</p>}
                      {shipment?.delivered_at && <p>Delivered on: {new Date(shipment.delivered_at).toLocaleDateString("en-NG", { dateStyle: "medium" })}</p>}
                      {order.fulfillment_notes && <p>{order.fulfillment_notes}</p>}
                      {(order.tracking_url || shipment?.tracking_url) && <a className="text-link" href={order.tracking_url || shipment?.tracking_url || "#"} target="_blank" rel="noreferrer">Track shipment</a>}
                      {!order.shipping_carrier && !order.tracking_number && !order.tracking_url && !shipment && <p>Your order is paid. Dispatch and tracking details will appear here when available.</p>}
                    </div>;
                  })()
                    : order.payment_status !== "pending" && order.status === "confirmed" && order.delivery_fee !== null && order.total !== null
                      ? <PayOrderButton orderId={order.id} providers={providers} defaultProvider={defaultProvider} />
                      : null}
                </article>
              ))}
            </div>
          )}
      </div>
    </section>
  );
}
