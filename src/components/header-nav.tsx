"use client";

import {useState} from "react";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {Menu, X, UserRound, LogOut, ShieldCheck, ClipboardList} from "lucide-react";
import {CartIndicator} from "@/components/cart/cart-controls";
import {nav,whatsapp} from "@/lib/site";

type HeaderNavProps = {
  isLoggedIn: boolean;
  isAdmin?: boolean;
  allowRegistration?: boolean;
  whatsappNumber?: string;
};

export function HeaderNav({isLoggedIn,isAdmin=false,allowRegistration=true,whatsappNumber}: HeaderNavProps) {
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
        {isAdmin && <Link className="admin-access-link" href="/admin"><ShieldCheck size={16}/> <span>Admin</span></Link>}
        <Link className="account-entry" href="/account"><UserRound size={16}/> <span>My account</span></Link>
        <Link className="orders-entry" href="/account/orders" aria-label="View my orders"><ClipboardList size={16}/> <span>My orders</span></Link>
        <form action="/auth/signout" method="post"><button className="button outline account-signup" type="submit"><LogOut size={15}/> Sign out</button></form>
      </> : <>
        <Link className="account-entry" href="/login">Log in</Link>
        {allowRegistration && <Link className="button account-signup" href="/register">Sign up</Link>}
      </>}
      <a className="button quote-button" href={whatsapp("I would like a CCTV quote.",whatsappNumber)}>Get a quote</a>
      <button type="button" className="mobile-menu-toggle" aria-label={menuOpen?"Close navigation":"Open navigation"} aria-expanded={menuOpen} aria-controls="mobile-navigation" onClick={()=>setMenuOpen(value=>!value)}>
        {menuOpen?<X size={22}/>:<Menu size={22}/>}
      </button>
    </div>
    {menuOpen && <div className="mobile-navigation" id="mobile-navigation">
      <nav aria-label="Mobile navigation">
        {links.map(link=><Link key={link.href} href={link.href} className={isActive(link.href)?"mobile-nav-link active":"mobile-nav-link"} aria-current={isActive(link.href)?"page":undefined} onClick={()=>setMenuOpen(false)}>{link.label}</Link>)}
      </nav>
      <div className="mobile-navigation-account">
        {isLoggedIn ? <>{isAdmin && <Link href="/admin" onClick={()=>setMenuOpen(false)} className="mobile-admin-access"><ShieldCheck size={16}/> Admin dashboard</Link>}<Link href="/account" onClick={()=>setMenuOpen(false)}>My account</Link><Link href="/account/orders" onClick={()=>setMenuOpen(false)} className="mobile-orders-link"><ClipboardList size={16}/> View my orders</Link><form action="/auth/signout" method="post"><button type="submit" className="mobile-signout-button">Sign out</button></form></> : <><Link href="/login" onClick={()=>setMenuOpen(false)}>Log in</Link>{allowRegistration && <Link href="/register" onClick={()=>setMenuOpen(false)}>Create an account</Link>}</>}
        <a href={whatsapp("I would like a CCTV quote.",whatsappNumber)}>Request a quote on WhatsApp</a>
      </div>
    </div>}
  </div>;
}
