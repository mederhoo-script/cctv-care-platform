import "server-only";
import {site} from "@/lib/site";
import {createClient} from "@/lib/supabase/server";

export type PublicBusinessSettings = {name:string;tagline:string;phone:string;whatsapp:string;email:string;address:string;support_hours:string};
export type PublicStorefrontSettings = {show_prices:boolean;allow_customer_registration:boolean;quote_only_without_price:boolean};
export type PublicSeoSettings = {title:string;description:string;keywords:string};

async function readSetting(key:string):Promise<unknown>{
  try {
    const db=await createClient();
    if(!db)return null;
    const {data}=await db.from("site_settings").select("value").eq("key",key).maybeSingle();
    return data?.value ?? null;
  } catch { return null; }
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
export async function getPublicSeoSettings():Promise<PublicSeoSettings>{
  const fallback:PublicSeoSettings={title:"CCTV Care | Smarter Security Solutions",description:"Surveillance products, professional CCTV installation, security audits and ongoing support.",keywords:"CCTV, security cameras, installation, surveillance"};
  const value=await readSetting("seo") as Partial<PublicSeoSettings>|null;
  return value?{...fallback,...value}:fallback;
}
