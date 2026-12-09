import type {Metadata} from "next";
import "./globals.css";
import {Header} from "@/components/header";
import {Footer} from "@/components/footer";
import {CartProvider} from "@/components/cart/cart-provider";

export const metadata:Metadata={title:{default:"CCTV Care | Smarter Security Solutions",template:"%s | CCTV Care"},description:"Surveillance products, professional CCTV installation, security audits and ongoing support.",metadataBase:new URL(process.env.NEXT_PUBLIC_SITE_URL||"http://localhost:3000")};

export default function Layout({children}:{children:React.ReactNode}) {
  return <html lang="en"><body><CartProvider><Header/><main>{children}</main><Footer/></CartProvider></body></html>;
}