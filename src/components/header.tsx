import Link from "next/link";
import {nav,site,whatsapp} from "@/lib/site";
import {CartIndicator} from "@/components/cart/cart-controls";

export function Header() {
  return <header className="site-header">
    <div className="topbar"><div className="container"><span>Professional surveillance. Dependable support.</span><a href={"tel:"+site.phone}>{site.phone}</a></div></div>
    <div className="container nav">
      <Link href="/" className="brand">CCTV<b>CARE</b></Link>
      <nav className="navlinks" aria-label="Main navigation">{nav.map(([label,href])=><Link key={href} href={href}>{label}</Link>)}</nav>
      <div className="nav-actions">
        <CartIndicator/>
        <Link className="text-link account-link" href="/login">Log in</Link>
        <Link className="button account-signup" href="/register">Sign up</Link>
        <a className="button quote-button" href={whatsapp("I would like a CCTV quote.")}>Get a quote</a>
      </div>
    </div>
  </header>;
}