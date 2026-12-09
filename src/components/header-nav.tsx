"use client";

import {useState} from "react";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {Menu, X, UserRound, LogOut} from "lucide-react";
import {CartIndicator} from "@/components/cart/cart-controls";
import {nav,whatsapp} from "@/lib/site";

export function HeaderNav({isLoggedIn}:{isLoggedIn:boolean}) {
  const pathname = usePathname();
  const [menuOpen,setMenuOpen] = useState(false);
  const links = nav.map(([label,href]) => ({label,href}));
  const isActive = (href:string) => href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");

  return <div className="header-navigation">
    <nav className="navlinks" aria-label="Main navigation">
      {links.map(link=><Link key={link.href} href={link.href} className={isActive(link.href)?"nav-link active":"nav-link"} aria-current={isActive(link.href)?"page":undefined}>{link.label}</Link>)}
    </nav>
    <div className="nav-actions">
      <CartIndicator/>
      {isLoggedIn ? <>
        <Link className="account-entry" href="/account"><UserRound size={16}/> <span>My account</span></Link>
        <Link className="button outline account-signup" href="/auth/signout"><LogOut size={15}/> Sign out</Link>
      </> : <>
        <Link className="account-entry" href="/login">Log in</Link>
        <Link className="button account-signup" href="/register">Sign up</Link>
      </>}
      <a className="button quote-button" href={whatsapp("I would like a CCTV quote.")}>Get a quote</a>
      <button type="button" className="mobile-menu-toggle" aria-label={menuOpen?"Close navigation":"Open navigation"} aria-expanded={menuOpen} aria-controls="mobile-navigation" onClick={()=>setMenuOpen(value=>!value)}>
        {menuOpen?<X size={22}/>:<Menu size={22}/>}
      </button>
    </div>
    {menuOpen && <div className="mobile-navigation" id="mobile-navigation">
      <nav aria-label="Mobile navigation">
        {links.map(link=><Link key={link.href} href={link.href} className={isActive(link.href)?"mobile-nav-link active":"mobile-nav-link"} aria-current={isActive(link.href)?"page":undefined} onClick={()=>setMenuOpen(false)}>{link.label}</Link>)}
      </nav>
      <div className="mobile-navigation-account">
        {isLoggedIn ? <><Link href="/account" onClick={()=>setMenuOpen(false)}>My account</Link><Link href="/auth/signout" onClick={()=>setMenuOpen(false)}>Sign out</Link></> : <><Link href="/login" onClick={()=>setMenuOpen(false)}>Log in</Link><Link href="/register" onClick={()=>setMenuOpen(false)}>Create an account</Link></>}
        <a href={whatsapp("I would like a CCTV quote.")}>Request a quote on WhatsApp</a>
      </div>
    </div>}
  </div>;
}
