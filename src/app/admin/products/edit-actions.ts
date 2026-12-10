"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";

const editSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  description: z.string().trim().max(5000),
  brand: z.string().trim().max(120),
  categoryId: z.string(),
  price: z.string(),
  compare_at_price: z.string(),
  specifications: z.string().max(10000),
  features: z.string().max(5000),
  compatibility_notes: z.string().max(1500),
  warranty_text: z.string().max(500),
  stock: z.string(),
  status: z.enum(["draft", "active", "archived"]),
});

export async function updateProduct(formData: FormData): Promise<void> {
  const parsed = editSchema.safeParse({
    id: formData.get("id"),
    name: formData.get("name"),
    slug: formData.get("slug"),
    description: formData.get("description") || "",
    brand: formData.get("brand") || "",
    categoryId: formData.get("categoryId") || "",
    price: formData.get("price") || "",
    compare_at_price: formData.get("compare_at_price") || "",
    specifications: formData.get("specifications") || "{}",
    features: formData.get("features") || "",
    compatibility_notes: formData.get("compatibility_notes") || "",
    warranty_text: formData.get("warranty_text") || "",
    stock: formData.get("stock") || "0",
    status: formData.get("status"),
  });

  if (!parsed.success) redirect("/admin/products?notice=Please%20check%20the%20product%20details.");
  const price = parsed.data.price.trim() ? Number(parsed.data.price) : null;
  const compareAtPrice = parsed.data.compare_at_price.trim()
    ? Number(parsed.data.compare_at_price)
    : null;
  const stock = Number(parsed.data.stock);
  let specifications: Record<string,string>;
  try { const raw=JSON.parse(parsed.data.specifications||"{}"); if(!raw||Array.isArray(raw)||typeof raw!=="object"||Object.values(raw).some(value=>typeof value!=="string"&&typeof value!=="number"&&typeof value!=="boolean")) throw new Error(); specifications=Object.fromEntries(Object.entries(raw).map(([key,value])=>[key.slice(0,80),String(value).slice(0,300)])); } catch { redirect(`/admin/products/${parsed.data.id}?notice=Technical%20specifications%20must%20be%20valid%20JSON.`); }
  const features=parsed.data.features.split(/\r?\n/).map(value=>value.trim()).filter(Boolean).slice(0,30);
  if (price !== null && (!Number.isFinite(price) || price < 0)) {
    redirect(`/admin/products/${parsed.data.id}?notice=Enter%20a%20valid%20non-negative%20price.`);
  }
  if (!Number.isSafeInteger(stock) || stock < 0) {
    redirect(`/admin/products/${parsed.data.id}?notice=Enter%20a%20valid%20whole-number%20stock%20quantity.`);
  }

  if(compareAtPrice!==null&&(price===null||!Number.isFinite(compareAtPrice)||compareAtPrice<0||compareAtPrice<=price))redirect(`/admin/products/${parsed.data.id}?notice=Old%20price%20must%20be%20higher%20than%20selling%20price.`);

  const image=formData.get("image");
  const imageFile=image instanceof File&&image.size>0?image:null;
  if(imageFile&&(!["image/jpeg","image/png","image/webp"].includes(imageFile.type)||imageFile.size>3*1024*1024))redirect("/admin/products/"+parsed.data.id+"?notice=Product%20image%20must%20be%20JPG%2C%20PNG%20or%20WebP%20and%20no%20larger%20than%203%20MB.");

  const { db } = await requireAdmin();
  const { error } = await db.from("products").update({
    name: parsed.data.name,
    slug: parsed.data.slug,
    description: parsed.data.description,
    brand: parsed.data.brand || null,
    category_id: parsed.data.categoryId || null,
    price,
    compare_at_price: compareAtPrice,
    specifications,
    features,
    compatibility_notes: parsed.data.compatibility_notes.trim()||null,
    warranty_text: parsed.data.warranty_text.trim()||null,
    currency: "NGN",
    status: parsed.data.status,
  }).eq("id", parsed.data.id);

  if (error) {
    const notice = error.code === "23505" ? "That%20product%20slug%20is%20already%20in%20use." : "The%20product%20could%20not%20be%20updated.";
    redirect(`/admin/products/${parsed.data.id}?notice=${notice}`);
  }

  if(imageFile){
    const ext=imageFile.type==="image/jpeg"?"jpg":imageFile.type==="image/png"?"png":"webp";
    const imagePath=parsed.data.id+"/"+crypto.randomUUID()+"."+ext;
    const {error:uploadError}=await db.storage.from("product-media").upload(imagePath,imageFile,{contentType:imageFile.type,cacheControl:"3600",upsert:false});
    if(uploadError)redirect("/admin/products/"+parsed.data.id+"?notice=Product%20image%20upload%20failed.");
    const {error:imageUpdateError}=await db.from("products").update({image_path:imagePath}).eq("id",parsed.data.id);
    if(imageUpdateError){await db.storage.from("product-media").remove([imagePath]);redirect("/admin/products/"+parsed.data.id+"?notice=Product%20image%20could%20not%20be%20saved.");}
  }

  const { data: variants, error: variantsError } = await db
    .from("product_variants")
    .select("id")
    .eq("product_id", parsed.data.id);
  if (variantsError || (variants?.length ?? 0) > 1) {
    redirect(`/admin/products/${parsed.data.id}?notice=Inventory%20could%20not%20be%20updated.%20This%20product%20has%20multiple%20variants.`);
  }
  if (variants?.[0]) {
    const { error: stockError } = await db.from("product_variants").update({ stock_quantity: stock }).eq("id", variants[0].id);
    if (stockError) redirect(`/admin/products/${parsed.data.id}?notice=Product%20saved%2C%20but%20inventory%20could%20not%20be%20updated.`);
  } else {
    const { error: stockError } = await db.from("product_variants").insert({ product_id: parsed.data.id, stock_quantity: stock, option_values: { label: "Standard" } });
    if (stockError) redirect(`/admin/products/${parsed.data.id}?notice=Product%20saved%2C%20but%20inventory%20could%20not%20be%20created.`);
  }

  revalidatePath("/products");
  revalidatePath(`/products/${parsed.data.slug}`);
  revalidatePath("/admin/products");
  redirect("/admin/products?notice=Product%20updated%20successfully.");
}
