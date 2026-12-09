import Link from "next/link";
import {HeaderNav} from "@/components/header-nav";
import {getPublicBusinessSettings,getPublicStorefrontSettings} from "@/lib/site-settings";
import {createClient} from "@/lib/supabase/server";

export async function Header() {
  const [db, business, storefront] = await Promise.all([createClient(), getPublicBusinessSettings(), getPublicStorefrontSettings()]);
  let isLoggedIn = false;
  if (db) {
    const {data:{user}} = await db.auth.getUser();
    isLoggedIn = Boolean(user);
  }

  return <header className="site-header">
    <div className="topbar"><div className="container"><span>Professional surveillance. Dependable support.</span><a href={"tel:"+business.phone}>{business.phone}</a></div></div>
    <div className="container nav">
      <Link href="/" className="brand" aria-label={business.name+" home"}>CCTV<b>CARE</b></Link>
      <HeaderNav isLoggedIn={isLoggedIn} allowRegistration={storefront.allow_customer_registration} whatsappNumber={business.whatsapp}/>
    </div>
  </header>;
}
