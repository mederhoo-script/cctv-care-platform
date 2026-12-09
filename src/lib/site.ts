export const site={name:"CCTV Care",promise:"Making security smarter, more accessible and more reliable.",phone:"08052866049",whatsapp:"2348052866049"};
export const nav=[["Home","/"],["Products","/products"],["Installation","/installation"],["Security audits","/security-audits"],["Support","/support"],["About","/about"],["Contact","/contact"]] as const;
export const whatsapp=(text="Hello CCTV Care, I would like to make an enquiry.", number=site.whatsapp)=>"https://wa.me/"+number.replace(/\D/g,"")+"?text="+encodeURIComponent(text);
export type PublicBusinessSettings = {name:string;tagline:string;phone:string;whatsapp:string;email:string;address:string;support_hours:string};
export type PublicStorefrontSettings = {show_prices:boolean;allow_customer_registration:boolean;quote_only_without_price:boolean};
export async function getPublicBusinessSettings():Promise<PublicBusinessSettings>{
  const fallback:PublicBusinessSettings={...site,email:"",address:"",support_hours:""};
  try {
    const {createClient}=await import("@/lib/supabase/server");
    const db=await createClient();
    if(!db)return fallback;
    const {data}=await db.from("site_settings").select("value").eq("key","business").maybeSingle();
    const value=data?.value as Partial<PublicBusinessSettings>|null;
    return value?{...fallback,...value}:fallback;
  } catch { return fallback; }
}
export async function getPublicStorefrontSettings():Promise<PublicStorefrontSettings>{
  const fallback:PublicStorefrontSettings={show_prices:true,allow_customer_registration:true,quote_only_without_price:true};
  try {
    const {createClient}=await import("@/lib/supabase/server");
    const db=await createClient();
    if(!db)return fallback;
    const {data}=await db.from("site_settings").select("value").eq("key","storefront").maybeSingle();
    const value=data?.value as Partial<PublicStorefrontSettings>|null;
    return value?{...fallback,...value}:fallback;
  } catch { return fallback; }
}

export type PublicSeoSettings = {title:string;description:string;keywords:string};
export async function getPublicSeoSettings():Promise<PublicSeoSettings>{
  const fallback:PublicSeoSettings={title:"CCTV Care | Smarter Security Solutions",description:"Surveillance products, professional CCTV installation, security audits and ongoing support.",keywords:"CCTV, security cameras, installation, surveillance"};
  try {
    const {createClient}=await import("@/lib/supabase/server");
    const db=await createClient();
    if(!db)return fallback;
    const {data}=await db.from("site_settings").select("value").eq("key","seo").maybeSingle();
    const value=data?.value as Partial<PublicSeoSettings>|null;
    return value?{...fallback,...value}:fallback;
  } catch { return fallback; }
}
