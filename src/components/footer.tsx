import Link from "next/link";
import {getPublicBusinessSettings} from "@/lib/site-settings";
import {whatsapp} from "@/lib/site";
export async function Footer(){
  const business=await getPublicBusinessSettings();
  return <footer className="footer"><div className="container footgrid">
    <div><Link href="/" className="brand" style={{color:"white"}}>{business.name}</Link><p>{business.tagline}</p><a href={whatsapp("Hello "+business.name+", I would like to make an enquiry.",business.whatsapp)}>Chat with our team ↗</a></div>
    <div><h3>Explore</h3><Link href="/products">Products</Link><Link href="/installation">Installation</Link><Link href="/security-audits">Security audits</Link><Link href="/support">Support</Link></div>
    <div><h3>Company</h3><Link href="/about">About</Link><Link href="/distributors">Become a distributor</Link><Link href="/contact">Contact</Link></div>
    <div><h3>Contact</h3><a href={"tel:"+business.phone}>{business.phone}</a>{business.email&&<a href={"mailto:"+business.email}>{business.email}</a>}<span>{business.address||"Contact us for our business address"}</span>{business.support_hours&&<span>{business.support_hours}</span>}</div>
  </div><div className="container footbottom">© {new Date().getFullYear()} {business.name}. All rights reserved.</div></footer>;
}
