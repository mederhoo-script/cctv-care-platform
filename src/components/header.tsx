import Link from "next/link";
import {HeaderNav} from "@/components/header-nav";
import {getPublicBusinessSettings} from "@/lib/site";
import {createClient} from "@/lib/supabase/server";

export async function Header() {
  const [db, business] = await Promise.all([createClient(), getPublicBusinessSettings()]);
  let isLoggedIn = false;
  if (db) {
    const {data:{user}} = await db.auth.getUser();
    isLoggedIn = Boolean(user);
  }

  return <header className="site-header">
    <div className="topbar"><div className="container"><span>Professional surveillance. Dependable support.</span><a href={"tel:"+business.phone}>{business.phone}</a></div></div>
    <div className="container nav">
      <Link href="/" className="brand" aria-label={business.name+" home"}>CCTV<b>CARE</b></Link>
      <HeaderNav isLoggedIn={isLoggedIn}/>
    </div>
  </header>;
}
