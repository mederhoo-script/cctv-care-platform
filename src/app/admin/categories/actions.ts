"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function saveCategory(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get("id") || "").trim();
  const name = String(formData.get("name") || "").trim();
  const slug = String(formData.get("slug") || "").trim().toLowerCase();
  const description = String(formData.get("description") || "").trim();
  const rawOrder = String(formData.get("display_order") || "0").trim();
  const display_order = Number(rawOrder);
  const is_active = formData.get("is_active") === "on";
  const image=formData.get("image");
  const imageFile=image instanceof File&&image.size>0?image:null;
  if(imageFile&&(!["image/jpeg","image/png","image/webp"].includes(imageFile.type)||imageFile.size>3*1024*1024))throw new Error("Category images must be JPG, PNG or WebP and no larger than 3 MB.");

  if (name.length < 2 || name.length > 100) throw new Error("Category name must be between 2 and 100 characters.");
  if (!slugPattern.test(slug) || slug.length > 120) throw new Error("Use a lowercase URL slug with letters, numbers and hyphens.");
  if (description.length > 300 || !/^\d{1,4}$/.test(rawOrder) || !Number.isInteger(display_order)) {
    throw new Error("Check the category description and display order.");
  }

  const admin = createAdminClient();
  let image_path: string | undefined;
  if(imageFile){
    const ext=imageFile.type==="image/jpeg"?"jpg":imageFile.type==="image/png"?"png":"webp";
    image_path="categories/"+(id||crypto.randomUUID())+"/"+crypto.randomUUID()+"."+ext;
    const {error:uploadError}=await admin.storage.from("product-media").upload(image_path,imageFile,{contentType:imageFile.type,cacheControl:"3600",upsert:false});
    if(uploadError)throw new Error("Category image upload failed. Check product-media storage policies.");
  }
  const values = { name, slug, description, display_order, is_active,...(image_path?{image_path}:{}) };
  const result = id
    ? await admin.from("categories").update(values).eq("id", id)
    : await admin.from("categories").insert(values);
  if (result.error) throw new Error(result.error.code === "23505" ? "That category slug is already in use." : "The category could not be saved.");
  revalidatePath("/admin/categories");
  revalidatePath("/products");
  revalidatePath("/");
}

export async function deleteCategory(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get("id") || "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Invalid category.");
  const admin = createAdminClient();
  const { count, error: countError } = await admin.from("products").select("id", { count: "exact", head: true }).eq("category_id", id);
  if (countError) throw new Error("Could not check products linked to this category.");
  if ((count || 0) > 0) throw new Error("This category still contains products. Deactivate it instead of deleting it.");
  const { error } = await admin.from("categories").delete().eq("id", id);
  if (error) throw new Error("The category could not be deleted.");
  revalidatePath("/admin/categories");
  revalidatePath("/products");
}
