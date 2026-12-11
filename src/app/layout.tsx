import type {Metadata} from "next";
import "./globals.css";
import {Header} from "@/components/header";
import {Footer} from "@/components/footer";
import {CartProvider} from "@/components/cart/cart-provider";
import {getPublicSeoSettings,getPublicBrandSettings,getPublicPromotionSettings} from "@/lib/site-settings";
import {StorefrontOverlays} from "@/components/storefront-overlays";

export async function generateMetadata():Promise<Metadata>{const seo=await getPublicSeoSettings();return {title:{default:seo.title,template:"%s | CCTV Care"},description:seo.description,keywords:seo.keywords.split(",").map(value=>value.trim()).filter(Boolean),metadataBase:new URL(process.env.NEXT_PUBLIC_SITE_URL||"http://localhost:3000"),icons:{icon:"/logo.jpg",shortcut:"/logo.jpg",apple:"/logo.jpg"}};}

export default async function Layout({children}:{children:React.ReactNode}) {
  const [brand,promotion]=await Promise.all([getPublicBrandSettings(),getPublicPromotionSettings()]);
  return <html lang="en"><body style={{"--navy":brand.primary,"--blue":brand.secondary,"--surface":brand.background} as React.CSSProperties}><CartProvider><Header/><main>{children}</main><Footer/><StorefrontOverlays promotion={promotion}/></CartProvider></body></html>;
}