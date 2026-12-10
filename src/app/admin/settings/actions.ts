"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { availablePaymentProviders, testPaymentGatewayConnection, type PaymentProvider } from "@/lib/payments/providers";
import { getGatewayConfig, saveGatewayConfig } from "@/lib/payments/credentials";

function textValue(form: FormData, key: string, max: number) {
  const value = String(form.get(key) || "").trim();
  if (value.length > max) throw new Error(`${key} is too long.`);
  return value;
}

export async function saveAdminSettings(form: FormData): Promise<void> {
  const { user } = await requireAdmin();
  const key = String(form.get("settingsKey") || "");
  let value: Record<string, string | boolean>;

  if (key === "business") {
    const name = textValue(form, "name", 100);
    const phone = textValue(form, "phone", 30);
    const whatsapp = textValue(form, "whatsapp", 20).replace(/\D/g, "");
    const email = textValue(form, "email", 254);
    value = {
      name,
      tagline: textValue(form, "tagline", 220),
      phone,
      whatsapp,
      email,
      address: textValue(form, "address", 300),
      support_hours: textValue(form, "support_hours", 160),
    };
    if (!name || !phone || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      throw new Error("Enter a business name, phone number and valid email address.");
    }
  } else if (key === "brand") {
    const primary = textValue(form, "primary", 7);
    const secondary = textValue(form, "secondary", 7);
    const background = textValue(form, "background", 7);
    if (![primary, secondary, background].every(color => /^#[0-9a-f]{6}$/i.test(color))) throw new Error("Use valid six-digit hex colours.");
    value = { primary, secondary, background };
  } else if (key === "storefront") {
    value = {
      currency: "NGN",
      show_prices: form.get("show_prices") === "on",
      allow_customer_registration: form.get("allow_customer_registration") === "on",
    };
  } else if (key === "payments") {
    const provider = textValue(form, "default_provider", 20);
    if (!(["paystack", "flutterwave", "monnify"] as string[]).includes(provider) || !(await availablePaymentProviders()).includes(provider as PaymentProvider)) {
      throw new Error("Choose a payment gateway with valid server credentials configured.");
    }
    value = { default_provider: provider };
  } else if (key === "homepage") {
    value = {
      eyebrow: textValue(form, "eyebrow", 100),
      title: textValue(form, "title", 160),
      description: textValue(form, "description", 400),
      primary_cta: textValue(form, "primary_cta", 60),
      secondary_cta: textValue(form, "secondary_cta", 60),
    };
    if (!value.title || !value.description || !value.primary_cta || !value.secondary_cta) {
      throw new Error("Complete the homepage title, description and button labels.");
    }
  } else if (key === "seo") {
    const title = textValue(form, "title", 160);
    const description = textValue(form, "description", 320);
    value = {
      title,
      description,
      keywords: textValue(form, "keywords", 500),
    };
    if (!title || !description) throw new Error("SEO title and description are required.");
  } else {
    throw new Error("Unknown settings section.");
  }

  const admin = createAdminClient();
  const { error } = await admin.from("site_settings").upsert({
    key, value, updated_at: new Date().toISOString(), updated_by: user.id,
  }, { onConflict: "key" });
  if (error) throw new Error("Settings could not be saved. Confirm migration 0018 has been applied.");
  revalidatePath("/", "layout");
  revalidatePath("/admin/settings");
  redirect("/admin/settings?saved=" + key);
}


export async function savePaymentGateway(form: FormData): Promise<void> {
  const { user } = await requireAdmin();
  const provider = textValue(form, "provider", 20) as PaymentProvider;
  if (!["paystack", "flutterwave", "monnify"].includes(provider)) throw new Error("Unsupported payment gateway.");

  let failure = "";
  try {
    const current = await getGatewayConfig(provider);
    const supplied = (key: string) => textValue(form, key, 500);
    const secretKey = supplied("secret_key") || current.secretKey || "";
    const webhookSecret = supplied("webhook_secret") || current.webhookSecret || "";
    const apiKey = supplied("api_key") || current.apiKey || "";
    const contractCode = supplied("contract_code") || current.contractCode || "";
    const mode = supplied("mode");
    if (mode !== "test" && mode !== "live") throw new Error("Choose test or live mode.");

    const enabled = form.get("enabled") === "on";
    if (enabled && provider === "paystack") {
      const expectedPrefix = mode === "test" ? "sk_test_" : "sk_live_";
      if (!secretKey.startsWith(expectedPrefix)) throw new Error(`The Paystack secret key does not match the selected ${mode} environment.`);
    }
    if (enabled && provider === "flutterwave") {
      const matchesMode = mode === "test"
        ? secretKey.startsWith("FLWSECK_TEST-")
        : secretKey.startsWith("FLWSECK-") && !secretKey.startsWith("FLWSECK_TEST-");
      if (!matchesMode) throw new Error(`The Flutterwave secret key does not match the selected ${mode} environment.`);
    }

    const baseUrl = provider === "monnify"
      ? mode === "test" ? "https://sandbox.monnify.com" : "https://api.monnify.com"
      : current.baseUrl;

    await saveGatewayConfig(provider, {
      enabled,
      mode,
      secretKey,
      webhookSecret: provider === "monnify" ? secretKey : provider === "paystack" ? (webhookSecret || secretKey) : webhookSecret,
      apiKey,
      contractCode,
      baseUrl,
    }, user.id);
  } catch (error) {
    failure = error instanceof Error ? error.message : "Gateway settings could not be saved.";
  }

  if (failure) redirect("/admin/settings?gatewaySave=failed&gatewayMessage=" + encodeURIComponent(failure));
  revalidatePath("/admin/settings");
  revalidatePath("/checkout/complete");
  revalidatePath("/account/orders");
  redirect("/admin/settings?saved=gateway-" + provider);
}


export async function testPaymentGateway(form: FormData): Promise<void> {
  await requireAdmin();
  const provider = textValue(form, "provider", 20) as PaymentProvider;
  if (!["paystack", "flutterwave", "monnify"].includes(provider)) throw new Error("Unsupported payment gateway.");
  let failure = "";
  try {
    await testPaymentGatewayConnection(provider);
  } catch (error) {
    failure = error instanceof Error ? error.message : "The provider connection test failed.";
  }
  if (failure) redirect("/admin/settings?gatewayTest=failed-" + provider + "&gatewayTestMessage=" + encodeURIComponent(failure));
  redirect("/admin/settings?gatewayTest=success-" + provider);
}


export async function saveVisualSettings(form:FormData):Promise<void>{
  const {user}=await requireAdmin();
  const admin=createAdminClient();
  const {data:homepageRow}=await admin.from("site_settings").select("value").eq("key","homepage").maybeSingle();
  const homepage={...(homepageRow?.value&&typeof homepageRow.value==="object"?homepageRow.value as Record<string,unknown>:{})};
  const heroFile=form.get("hero_image");
  const serviceFiles=[["service_installation_image","site/services/installation/"],["service_assessment_image","site/services/assessment/"],["service_support_image","site/services/support/"]] as const;
  const totalUploadSize=[heroFile,form.get("hero_foreground_image"),form.get("promo_image"),...serviceFiles.map(([field])=>form.get(field))].reduce((total,file)=>total+(file instanceof File?file.size:0),0);
  if(totalUploadSize>3*1024*1024)throw new Error("Keep the combined image upload size below 3 MB per save. Compress images before uploading.");
  const foregroundFile=form.get("hero_foreground_image");
  if(heroFile instanceof File&&heroFile.size>0){
    if(!["image/jpeg","image/png","image/webp"].includes(heroFile.type)||heroFile.size>3*1024*1024)throw new Error("Hero image must be JPG, PNG or WebP and no larger than 3 MB.");
    const ext=heroFile.type==="image/jpeg"?"jpg":heroFile.type==="image/png"?"png":"webp";
    const path="site/hero/"+crypto.randomUUID()+"."+ext;
    const {error}=await admin.storage.from("product-media").upload(path,heroFile,{contentType:heroFile.type,cacheControl:"3600",upsert:false});
    if(error)throw new Error("Hero image upload failed.");
    homepage.hero_background_image=path;
  }
  if(foregroundFile instanceof File&&foregroundFile.size>0){
    if(!["image/jpeg","image/png","image/webp"].includes(foregroundFile.type)||foregroundFile.size>3*1024*1024)throw new Error("Hero feature image must be JPG, PNG or WebP and no larger than 8 MB.");
    const ext=foregroundFile.type==="image/jpeg"?"jpg":foregroundFile.type==="image/png"?"png":"webp";
    const path="site/hero-feature/"+crypto.randomUUID()+"."+ext;
    const {error}=await admin.storage.from("product-media").upload(path,foregroundFile,{contentType:foregroundFile.type,cacheControl:"3600",upsert:false});
    if(error)throw new Error("Hero feature image upload failed.");
    homepage.hero_foreground_image=path;
  }
  for(const [field,prefix] of serviceFiles){const file=form.get(field);if(file instanceof File&&file.size>0){if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>3*1024*1024)throw new Error("Service images must be JPG, PNG or WebP and no larger than 3 MB each.");const ext=file.type==="image/jpeg"?"jpg":file.type==="image/png"?"png":"webp";const path=prefix+crypto.randomUUID()+"."+ext;const {error}=await admin.storage.from("product-media").upload(path,file,{contentType:file.type,cacheControl:"3600",upsert:false});if(error)throw new Error("A service category image could not be uploaded.");homepage[field]=path;}}
  const {error:heroError}=await admin.from("site_settings").upsert({key:"homepage",value:homepage,updated_at:new Date().toISOString(),updated_by:user.id},{onConflict:"key"});
  if(heroError)throw new Error("Homepage image settings could not be saved.");
  const {data:promoRow}=await admin.from("site_settings").select("value").eq("key","promotion").maybeSingle();
  const previous=promoRow?.value&&typeof promoRow.value==="object"?promoRow.value as Record<string,unknown>:{};
  const promoFile=form.get("promo_image");
  let image_path=typeof previous.image_path==="string"?previous.image_path:"";
  if(promoFile instanceof File&&promoFile.size>0){
    if(!["image/jpeg","image/png","image/webp"].includes(promoFile.type)||promoFile.size>3*1024*1024)throw new Error("Promotion image must be JPG, PNG or WebP and no larger than 8 MB.");
    const ext=promoFile.type==="image/jpeg"?"jpg":promoFile.type==="image/png"?"png":"webp";
    image_path="site/promotions/"+crypto.randomUUID()+"."+ext;
    const {error}=await admin.storage.from("product-media").upload(image_path,promoFile,{contentType:promoFile.type,cacheControl:"3600",upsert:false});
    if(error)throw new Error("Promotion image upload failed.");
  }
  const enabled=form.get("promo_enabled")==="on";
  const title=String(form.get("promo_title")||"").trim().slice(0,120);
  const message=String(form.get("promo_message")||"").trim().slice(0,350);
  const cta_label=String(form.get("promo_cta_label")||"").trim().slice(0,50);
  const cta_url=String(form.get("promo_cta_url")||"/products").trim().slice(0,300);
  const starts_at=String(form.get("promo_starts_at")||"").trim();
  const ends_at=String(form.get("promo_ends_at")||"").trim();
  if(enabled&&(!title||!message||!cta_label||(!cta_url.startsWith("/")&&!cta_url.startsWith("https://"))))throw new Error("Complete the promotion title, message, button label and a valid internal or HTTPS destination.");
  if(starts_at&&ends_at&&Date.parse(starts_at)>=Date.parse(ends_at))throw new Error("Promotion end date must be after its start date.");
  const {error:promoError}=await admin.from("site_settings").upsert({key:"promotion",value:{enabled,title,message,cta_label,cta_url,starts_at,ends_at,image_path},updated_at:new Date().toISOString(),updated_by:user.id},{onConflict:"key"});
  if(promoError)throw new Error("Promotion settings could not be saved. Apply migration 0021.");
  revalidatePath("/","layout");revalidatePath("/admin/settings");
  redirect("/admin/settings?saved=visuals");
}


export async function removePromotion():Promise<void>{
  const {user}=await requireAdmin();
  const admin=createAdminClient();
  const {data:row,error:readError}=await admin.from("site_settings").select("value").eq("key","promotion").maybeSingle();
  if(readError)throw new Error("The saved promotion could not be loaded.");
  const previous=row?.value&&typeof row.value==="object"?row.value as Record<string,unknown>:{};
  const imagePath=typeof previous.image_path==="string"?previous.image_path:"";
  const {error}=await admin.from("site_settings").upsert({key:"promotion",value:{enabled:false,title:"",message:"",cta_label:"",cta_url:"/products",starts_at:"",ends_at:"",image_path:""},updated_at:new Date().toISOString(),updated_by:user.id},{onConflict:"key"});
  if(error)throw new Error("The promotion could not be removed.");
  if(imagePath){const {error:storageError}=await admin.storage.from("product-media").remove([imagePath]);if(storageError)console.error("Promotion image cleanup failed",storageError.message);}
  revalidatePath("/","layout");
  revalidatePath("/admin/settings");
  redirect("/admin/settings?saved=promotion-removed");
}
