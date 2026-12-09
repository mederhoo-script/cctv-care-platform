import type {Metadata} from "next";
import "./globals.css";
import {Header} from "@/components/header";
import {Footer} from "@/components/footer";
import {CartProvider} from "@/components/cart/cart-provider";
import {getPublicSeoSettings} from "@/lib/site-settings";

export async function generateMetadata():Promise<Metadata>{const seo=await getPublicSeoSettings();return {title:{default:seo.title,template:"%s | CCTV Care"},description:seo.description,keywords:seo.keywords.split(",").map(value=>value.trim()).filter(Boolean),metadataBase:new URL(process.env.NEXT_PUBLIC_SITE_URL||"http://localhost:3000")};}

export default function Layout({children}:{children:React.ReactNode}) {
  return <html lang="en"><body><CartProvider><Header/><main>{children}</main><Footer/></CartProvider></body></html>;
}