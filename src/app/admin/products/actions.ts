"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";

const productSchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use a lowercase URL slug with hyphens."),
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
  status: z.enum(["draft", "active"]),
});

export type ProductAdminState = { status: "idle" | "success" | "error"; message: string; productName?: string };
export async function createProduct(
  _previous: ProductAdminState,
  formData: FormData,
): Promise<ProductAdminState> {
  const parsed = productSchema.safeParse({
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

  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message || "Check the product details and try again." };
  }

  const price = parsed.data.price.trim() ? Number(parsed.data.price) : null;
  const compareAtPrice = parsed.data.compare_at_price.trim()
    ? Number(parsed.data.compare_at_price)
    : null;
  const stock = Number(parsed.data.stock);
  let specifications: Record<string,string>;
  try { const raw=JSON.parse(parsed.data.specifications||"{}"); if(!raw||Array.isArray(raw)||typeof raw!=="object"||Object.values(raw).some(value=>typeof value!=="string"&&typeof value!=="number"&&typeof value!=="boolean")) throw new Error(); specifications=Object.fromEntries(Object.entries(raw).map(([key,value])=>[key.slice(0,80),String(value).slice(0,300)])); } catch { return {status:"error",message:"Technical specifications must be valid JSON containing simple key/value pairs."}; }
  const features=parsed.data.features.split(/\r?\n/).map(value=>value.trim()).filter(Boolean).slice(0,30);
  if ((price !== null && (!Number.isFinite(price) || price < 0)) || (compareAtPrice!==null&&(price===null||!Number.isFinite(compareAtPrice)||compareAtPrice<0||compareAtPrice<=price)) || !Number.isInteger(stock) || stock < 0) {
    return { status: "error", message: "Enter valid prices (the old price must be higher than the selling price) and a whole-number stock quantity." };
  }

  const image = formData.get("image");
  const imageFile = image instanceof File && image.size > 0 ? image : null;
  if (imageFile && (!["image/jpeg", "image/png", "image/webp"].includes(imageFile.type) || imageFile.size > 3 * 1024 * 1024)) {
    return { status: "error", message: "Product images must be JPG, PNG or WebP and no larger than 3 MB." };
  }

  const { db } = await requireAdmin();
  const { data: product, error } = await db
    .from("products")
    .insert({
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
      is_demo: false,
    })
    .select("id")
    .single();

  if (error || !product) {
    return { status: "error", message: error?.code === "23505" ? "That product URL slug is already in use." : "The product could not be saved. Check the details and try again." };
  }

  let imagePath: string | null = null;
  if (imageFile) {
    const extension = imageFile.type === "image/jpeg" ? "jpg" : imageFile.type === "image/png" ? "png" : "webp";
    imagePath = `${product.id}/${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await db.storage.from("product-media").upload(imagePath, imageFile, {
      contentType: imageFile.type,
      cacheControl: "3600",
      upsert: false,
    });
    if (uploadError) {
      await db.from("products").delete().eq("id", product.id);
      return { status: "error", message: "The product image could not be uploaded. Check storage policies and try again." };
    }
    const { error: imageUpdateError } = await db.from("products").update({ image_path: imagePath }).eq("id", product.id);
    if (imageUpdateError) {
      await db.storage.from("product-media").remove([imagePath]);
      await db.from("products").delete().eq("id", product.id);
      return { status: "error", message: "The product image could not be attached. Please try again." };
    }
  }

  const { error: variantError } = await db.from("product_variants").insert({
    product_id: product.id,
    stock_quantity: stock,
    option_values: { label: "Standard" },
  });

  if (variantError) {
    if (imagePath) await db.storage.from("product-media").remove([imagePath]);
    await db.from("products").delete().eq("id", product.id);
    return { status: "error", message: "The product could not be fully saved. Please try again." };
  }

  revalidatePath("/products");
  revalidatePath("/admin/products");
  return { status: "success", message: "Product saved successfully.", productName: parsed.data.name };
}

export async function updateProductStatus(formData: FormData): Promise<void> {
  const productId = String(formData.get("productId") || "");
  const nextStatus = String(formData.get("nextStatus") || "");

  if (!/^[0-9a-f-]{36}$/i.test(productId) || !["draft", "active", "archived"].includes(nextStatus)) {
    return;
  }

  const { db } = await requireAdmin();
  await db.from("products").update({ status: nextStatus }).eq("id", productId);
  revalidatePath("/products");
  revalidatePath("/admin/products");
}
