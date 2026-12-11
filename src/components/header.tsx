import Link from "next/link";
import Image from "next/image";
import {HeaderNav} from "@/components/header-nav";
import {getPublicBusinessSettings,getPublicStorefrontSettings} from "@/lib/site-settings";
import {createClient} from "@/lib/supabase/server";

export async function Header() {
  const [db, business, storefront] = await Promise.all([createClient(), getPublicBusinessSettings(), getPublicStorefrontSettings()]);
  let isLoggedIn = false;
  let isAdmin = false;
  if (db) {
    const {data:{user}} = await db.auth.getUser();
    isLoggedIn = Boolean(user);
    if (user) {
      const {data:profile} = await db.from("profiles").select("role").eq("id", user.id).maybeSingle();
      isAdmin = profile?.role === "admin";
    }
  }

  return <header className="site-header">
    <div className="topbar"><div className="container"><span>{business.tagline}</span><a href={"tel:"+business.phone}>{business.phone}</a></div></div>
    <div className="container nav">
      <Link href="/" className="brand" aria-label={business.name+" home"}><Image src="/logo.jpg" alt={business.name} width={144} height={48} priority /></Link>
      <HeaderNav isLoggedIn={isLoggedIn} isAdmin={isAdmin} allowRegistration={storefront.allow_customer_registration} whatsappNumber={business.whatsapp}/>
    </div>
  </header>;
}
