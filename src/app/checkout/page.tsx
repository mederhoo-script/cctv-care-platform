import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { requireUser } from "@/lib/auth";
import { availablePaymentProviders } from "@/lib/payments/providers";

export const metadata = { title: "Checkout | CCTV Care" };

export default async function CheckoutPage() {
  const { db, user } = await requireUser();
  const [{ data: profile }, { data: { user: authUser } }] = await Promise.all([
    db.from("profiles").select("full_name,phone").eq("id", user.id).maybeSingle(),
    db.auth.getUser(),
  ]);
  if (!authUser) redirect("/login?next=/checkout");
  const paymentAvailable = (await availablePaymentProviders()).length > 0;

  return (
    <section className="section">
      <div className="container checkout-container">
        <div className="heading">
          <span className="eyebrow">Almost there</span>
          <h1>Delivery details</h1>
          <p>Tell us where to deliver your CCTV equipment. You must be signed in to place an order.</p>
        </div>
        <CheckoutForm defaults={{ name: profile?.full_name || "", email: authUser.email || "", phone: profile?.phone || "" }} paymentAvailable={paymentAvailable} />
        <Link className="text-link" href="/cart">Back to cart</Link>
      </div>
    </section>
  );
}
