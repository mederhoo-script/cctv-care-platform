import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { availablePaymentProviders, configuredDefaultPaymentProvider } from "@/lib/payments/providers";
import { CheckoutComplete } from "@/components/checkout/checkout-complete";

export default async function CheckoutCompletePage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const params = await searchParams;
  if (!params.order) notFound();
  const { db, user } = await requireUser();
  const { data: order } = await db.from("orders")
    .select("id,order_number,status,payment_status,currency,subtotal,delivery_fee,total")
    .eq("order_number", params.order).eq("customer_id", user.id).maybeSingle();
  if (!order) notFound();

  return <CheckoutComplete
    order={order}
    providers={await availablePaymentProviders()}
    defaultProvider={await configuredDefaultPaymentProvider()}
  />;
}
