import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { getPublicStorefrontSettings } from "@/lib/site-settings";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const [settings, params] = await Promise.all([getPublicStorefrontSettings(), searchParams]);
  if (!settings.allow_customer_registration) {
    return <section className="section"><div className="container formbox"><span className="eyebrow">CCTV Care accounts</span><h1>Registration is currently closed</h1><p className="note">Please contact our team if you need an account or assistance with an existing order.</p><Link className="button" href="/contact">Contact CCTV Care</Link><p><Link href="/login">Already have an account? Sign in</Link></p></div></section>;
  }
  return <div className="auth"><AuthForm mode="register" next={params.next} /></div>;
}
