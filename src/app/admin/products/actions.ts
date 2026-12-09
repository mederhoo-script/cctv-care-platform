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
  stock: z.string(),
  status: z.enum(["draft", "active"]),
});

export type ProductAdminState = { status: "idle" | "success" | "error"; message: string };
export const initialProductAdminState: ProductAdminState = { status: "idle", message: "" };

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
    stock: formData.get("stock") || "0",
    status: formData.get("status"),
  });

  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message || "Check the product details and try again." };
  }

  const price = parsed.data.price.trim() ? Number(parsed.data.price) : null;
  const stock = Number(parsed.data.stock);
  if ((price !== null && (!Number.isFinite(price) || price < 0)) || !Number.isInteger(stock) || stock < 0) {
    return { status: "error", message: "Enter a valid non-negative price and whole-number stock quantity." };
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
      currency: "NGN",
      status: parsed.data.status,
      is_demo: false,
    })
    .select("id")
    .single();

  if (error || !product) {
    return { status: "error", message: error?.code === "23505" ? "That product URL slug is already in use." : "The product could not be saved. Check the details and try again." };
  }

  const { error: variantError } = await db.from("product_variants").insert({
    product_id: product.id,
    stock_quantity: stock,
    option_values: { label: "Standard" },
  });

  if (variantError) {
    await db.from("products").delete().eq("id", product.id);
    return { status: "error", message: "The product could not be fully saved. Please try again." };
  }

  revalidatePath("/products");
  revalidatePath("/admin/products");
  return { status: "success", message: "Product saved successfully." };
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
