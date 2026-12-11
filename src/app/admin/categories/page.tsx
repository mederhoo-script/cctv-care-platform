import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { deleteCategory, saveCategory } from "./actions";

export const metadata = { title: "Categories | CCTV Care Admin" };

function CategoryFields({ category }: { category?: { id: string; name: string; slug: string; description: string; display_order: number; is_active: boolean; image_path?:string|null } }) {
  return <>
    {category && <input type="hidden" name="id" value={category.id} />}
    <label className="admin-setting-field">Category name<input name="name" required minLength={2} maxLength={100} defaultValue={category?.name || ""} placeholder="CCTV cameras" /></label>
    <label className="admin-setting-field">URL slug<input name="slug" required maxLength={120} pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={category?.slug || ""} placeholder="cctv-cameras" /></label>
    <label className="admin-setting-field">Description<textarea name="description" rows={2} maxLength={300} defaultValue={category?.description || ""} placeholder="Short category description" /></label>
    <label className="admin-setting-field">Category image<input type="file" name="image" accept="image/jpeg,image/png,image/webp"/><small className="note">JPG, PNG or WebP · max 3 MB · recommended 900 × 700 px landscape.</small>{category?.image_path&&<small className="form-success image-saved-note">An image is saved. Upload another to replace it.</small>}</label>
    <div className="admin-settings-two">
      <label className="admin-setting-field">Display order<input name="display_order" type="number" min={0} max={9999} defaultValue={category?.display_order ?? 0} /></label>
      <label className="admin-setting-toggle"><input name="is_active" type="checkbox" defaultChecked={category?.is_active ?? true} /><span>Visible in public catalogue</span></label>
    </div>
  </>;
}

export default async function AdminCategoriesPage() {
  await requireAdmin();
  const admin = createAdminClient();
  const { data: categories, error } = await admin.from("categories")
    .select("id,name,slug,description,display_order,is_active,image_path")
    .order("display_order", { ascending: true }).order("name", { ascending: true });

  return <section className="section"><div className="container">
    <div className="admin-heading"><div><span className="eyebrow">Catalogue management</span><h1>Product categories</h1><p className="note">Create and organise catalogue categories. Deactivate a category to hide it without removing products assigned to it.</p></div></div>
    <div className="admin-product-layout">
      <article className="card admin-product-form">
        <h2>Add a category</h2>
        <form action={saveCategory} className="admin-settings-form" encType="multipart/form-data">
          <CategoryFields />
          <button className="button" type="submit">Create category</button>
        </form>
      </article>
      <div className="admin-list">
        <h2>Existing categories</h2>
        {error ? <p className="form-error">Categories could not be loaded.</p> : !categories?.length ? <p className="note">No categories yet.</p> :
          <div className="admin-category-list">{categories.map(category => <article className="admin-category-item" key={category.id}>
            <form action={saveCategory} className="admin-settings-form" encType="multipart/form-data">
              <CategoryFields category={{...category,description:category.description || ""}} />
              <div className="admin-category-actions"><button className="button outline" type="submit">Save changes</button></div>
            </form>
            <form action={deleteCategory} className="admin-category-delete"><input type="hidden" name="id" value={category.id}/><button className="text-link" type="submit">Delete category</button></form>
          </article>)}</div>
        }
      </div>
    </div>
  </div></section>;
}
