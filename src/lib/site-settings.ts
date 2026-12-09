import "server-only";
import {site} from "@/lib/site";
import {createClient} from "@/lib/supabase/server";

export type PublicBusinessSettings = {name:string;tagline:string;phone:string;whatsapp:string;email:string;address:string;support_hours:string};
export type PublicStorefrontSettings = {show_prices:boolean;allow_customer_registration:boolean;quote_only_without_price:boolean};
export type PublicSeoSettings = {title:string;description:string;keywords:string};
export type PublicBrandSettings = {primary:string;secondary:string;background:string};
export type PublicHomepageSettings = {eyebrow:string;title:string;description:string;primary_cta:string;secondary_cta:string};

async function readSetting(key:string):Promise<unknown>{
  try {
    const db=await createClient();
    if(!db)return null;
    const {data}=await db.from("site_settings").select("value").eq("key",key).maybeSingle();
    return data?.value ?? null;
  } catch { return null; }
}
export async function getPublicBrandSettings():Promise<PublicBrandSettings>{
  const fallback:PublicBrandSettings={primary:"#071b35",secondary:"#1677e8",background:"#f5f8fc"};
  const value=await readSetting("brand") as Partial<PublicBrandSettings>|null;
  const valid=(color:unknown,defaultValue:string)=>typeof color==="string"&&/^#[0-9a-f]{6}$/i.test(color)?color:defaultValue;
  return {primary:valid(value?.primary,fallback.primary),secondary:valid(value?.secondary,fallback.secondary),background:valid(value?.background,fallback.background)};
}
export async function getPublicBusinessSettings():Promise<PublicBusinessSettings>{
  const fallback:PublicBusinessSettings={name:site.name,tagline:site.promise,phone:site.phone,whatsapp:site.whatsapp,email:"",address:"",support_hours:""};
  const value=await readSetting("business") as Partial<PublicBusinessSettings>|null;
  return value?{...fallback,...value}:fallback;
}
export async function getPublicStorefrontSettings():Promise<PublicStorefrontSettings>{
  const fallback:PublicStorefrontSettings={show_prices:true,allow_customer_registration:true,quote_only_without_price:true};
  const value=await readSetting("storefront") as Partial<PublicStorefrontSettings>|null;
  return value?{...fallback,...value}:fallback;
}
export async function getPublicHomepageSettings():Promise<PublicHomepageSettings>{
  const fallback:PublicHomepageSettings={eyebrow:"Surveillance technology & professional services",title:"Your Trusted Partner for Smarter Security Solutions",description:"From the right surveillance equipment to professional installation and ongoing support, CCTV Care helps homes and businesses make confident security decisions.",primary_cta:"Shop surveillance products",secondary_cta:"Request an assessment"};
  const value=await readSetting("homepage") as Partial<PublicHomepageSettings>|null;
  return value?{...fallback,...value}:fallback;
}
export async function getPublicSeoSettings():Promise<PublicSeoSettings>{
  const fallback:PublicSeoSettings={title:"CCTV Care | Smarter Security Solutions",description:"Surveillance products, professional CCTV installation, security audits and ongoing support.",keywords:"CCTV, security cameras, installation, surveillance"};
  const value=await readSetting("seo") as Partial<PublicSeoSettings>|null;
  return value?{...fallback,...value}:fallback;
}
