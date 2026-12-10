import "server-only";
import {site} from "@/lib/site";
import {createClient} from "@/lib/supabase/server";

export type PublicBusinessSettings = {name:string;tagline:string;phone:string;whatsapp:string;email:string;address:string;support_hours:string};
export type PublicStorefrontSettings = {show_prices:boolean;allow_customer_registration:boolean};
export type PublicSeoSettings = {title:string;description:string;keywords:string};
export type PublicBrandSettings = {primary:string;secondary:string;background:string};
export type PublicHomepageSettings = {eyebrow:string;title:string;description:string;primary_cta:string;secondary_cta:string;hero_background_url:string|null;hero_foreground_url:string|null;hero_background_image?:string;hero_foreground_image?:string;service_installation_image?:string;service_assessment_image?:string;service_support_image?:string;service_installation_url?:string|null;service_assessment_url?:string|null;service_support_url?:string|null};
export type PublicPromotionSettings = {enabled:boolean;title:string;message:string;image_url:string|null;cta_label:string;cta_url:string;starts_at:string;ends_at:string};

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
  const fallback:PublicStorefrontSettings={show_prices:true,allow_customer_registration:true};
  const value=await readSetting("storefront") as Partial<PublicStorefrontSettings>|null;
  return value?{...fallback,...value}:fallback;
}
export async function getPublicHomepageSettings():Promise<PublicHomepageSettings>{
  const fallback:PublicHomepageSettings={eyebrow:"Surveillance technology & professional services",title:"Your Trusted Partner for Smarter Security Solutions",description:"From the right surveillance equipment to professional installation and ongoing support, CCTV Care helps homes and businesses make confident security decisions.",primary_cta:"Shop surveillance products",secondary_cta:"Request an assessment",hero_background_url:null,hero_foreground_url:null};
  const value=await readSetting("homepage") as Partial<PublicHomepageSettings>|null;
  const imagePath=typeof value?.hero_background_image==="string"?value.hero_background_image:"";
  const foregroundPath=typeof value?.hero_foreground_image==="string"?value.hero_foreground_image:"";
  const servicePaths={service_installation_url:typeof value?.service_installation_image==="string"?value.service_installation_image:"",service_assessment_url:typeof value?.service_assessment_image==="string"?value.service_assessment_image:"",service_support_url:typeof value?.service_support_image==="string"?value.service_support_image:""};
  const db=await createClient();
  const imageUrl=imagePath&&db?db.storage.from("product-media").getPublicUrl(imagePath).data.publicUrl:null;
  const foregroundUrl=foregroundPath&&db?db.storage.from("product-media").getPublicUrl(foregroundPath).data.publicUrl:null;
  const serviceUrls=Object.fromEntries(Object.entries(servicePaths).map(([key,path])=>[key,path&&db?db.storage.from("product-media").getPublicUrl(path).data.publicUrl:null]));
  return {...fallback,...value,...serviceUrls,hero_background_url:imageUrl,hero_foreground_url:foregroundUrl};
}
export async function getPublicPromotionSettings():Promise<PublicPromotionSettings|null>{
  const value=await readSetting("promotion") as (Partial<PublicPromotionSettings>&{image_path?:string})|null;
  if(!value||value.enabled!==true)return null;
  const now=Date.now(), start=value.starts_at?Date.parse(value.starts_at):0, end=value.ends_at?Date.parse(value.ends_at):0;
  if((start&&now<start)||(end&&now>end))return null;
  const db=await createClient();
  const imageUrl=value.image_path&&db?db.storage.from("product-media").getPublicUrl(value.image_path).data.publicUrl:null;
  return {enabled:true,title:value.title||"A special offer from CCTV Care",message:value.message||"",image_url:imageUrl,cta_label:value.cta_label||"Explore offers",cta_url:value.cta_url||"/products",starts_at:value.starts_at||"",ends_at:value.ends_at||""};
}
export async function getPublicSeoSettings():Promise<PublicSeoSettings>{
  const fallback:PublicSeoSettings={title:"CCTV Care | Smarter Security Solutions",description:"Surveillance products, professional CCTV installation, security audits and ongoing support.",keywords:"CCTV, security cameras, installation, surveillance"};
  const value=await readSetting("seo") as Partial<PublicSeoSettings>|null;
  return value?{...fallback,...value}:fallback;
}
