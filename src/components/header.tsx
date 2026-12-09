import {CartIndicator} from "@/components/cart/cart-controls";
import {HeaderNav} from "@/components/header-nav";
import {site} from "@/lib/site";
import {createClient} from "@/lib/supabase/server";

export async function Header() {
  const db = await createClient();
  let isLoggedIn = false;
  if (db) {
    const {data:{user}} = await db.auth.getUser();
    isLoggedIn = Boolean(user);
  }

  return <header className="site-header">
    <div className="topbar"><div className="container"><span>Professional surveillance. Dependable support.</span><a href={"tel:"+site.phone}>{site.phone}</a></div></div>
    <div className="container nav">
      <a href="/" className="brand" aria-label="CCTV Care home">CCTV<b>CARE</b></a>
      <HeaderNav isLoggedIn={isLoggedIn}/>
    </div>
  </header>;
}
