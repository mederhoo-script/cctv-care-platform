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
    status: formData.get("status"),
  });

  if (!parsed.success) redirect("/admin/products?notice=Please%20check%20the%20product%20details.");
  const price = parsed.data.price.trim() ? Number(parsed.data.price) : null;
  if (price !== null && (!Number.isFinite(price) || price < 0)) {
    redirect("/admin/products?notice=Enter%20a%20valid%20non-negative%20price.");
  }

  const { db } = await requireAdmin();
  const { error } = await db.from("products").update({
    name: parsed.data.name,
    slug: parsed.data.slug,
    description: parsed.data.description,
    brand: parsed.data.brand || null,
    category_id: parsed.data.categoryId || null,
    price,
    currency: "NGN",
    status: parsed.data.status,
  }).eq("id", parsed.data.id);

  if (error) {
    const notice = error.code === "23505" ? "That%20product%20slug%20is%20already%20in%20use." : "The%20product%20could%20not%20be%20updated.";
    redirect(`/admin/products/${parsed.data.id}?notice=${notice}`);
  }

  revalidatePath("/products");
  revalidatePath(`/products/${parsed.data.slug}`);
  revalidatePath("/admin/products");
  redirect("/admin/products?notice=Product%20updated%20successfully.");
}
