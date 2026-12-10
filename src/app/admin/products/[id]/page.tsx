import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { updateProduct } from "../edit-actions";

export const metadata: Metadata = { title: "Edit product" };

export default async function EditProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const { db } = await requireAdmin();
  const [{ data: product }, { data: categories }, { data: variants }] = await Promise.all([
    db.from("products").select("id,name,slug,description,brand,category_id,price,compare_at_price,image_path,status,specifications,features,compatibility_notes,warranty_text").eq("id", id).maybeSingle(),
    db.from("categories").select("id,name").eq("is_active", true).order("display_order"),
    db.from("product_variants").select("stock_quantity").eq("product_id", id),
  ]);
  if (!product) notFound();
  const stockQuantity = (variants ?? []).reduce((total, variant) => total + variant.stock_quantity, 0);

  return (
    <section className="section">
      <div className="container content">
        <Link className="text-link" href="/admin/products">← Back to product management</Link>
        <span className="eyebrow">CCTV Care administration</span>
        <h1>Edit product</h1>
        {query.notice && <p className="note" role="status">{query.notice}</p>}
        <form className="formbox admin-product-form" action={updateProduct} encType="multipart/form-data">
          <input type="hidden" name="id" value={product.id} />
          <div className="field">
            <label htmlFor="edit-name">Product name</label>
            <input id="edit-name" name="name" defaultValue={product.name} minLength={2} maxLength={160} required />
          </div>
          <div className="field">
            <label htmlFor="edit-slug">URL slug</label>
            <input id="edit-slug" name="slug" defaultValue={product.slug} pattern="[a-z0-9]+(-[a-z0-9]+)*" required />
          </div>
          <div className="field">
            <label htmlFor="edit-brand">Brand</label>
            <input id="edit-brand" name="brand" defaultValue={product.brand ?? ""} maxLength={120} />
          </div>
          <div className="field">
            <label htmlFor="edit-category">Category</label>
            <select id="edit-category" name="categoryId" defaultValue={product.category_id ?? ""}>
              <option value="">Uncategorised</option>
              {(categories ?? []).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="edit-product-image">Replace product image (optional)</label>
            <input id="edit-product-image" name="image" type="file" accept="image/jpeg,image/png,image/webp"/>
            <p className="note">JPG, PNG or WebP · max 3 MB · recommended 1000 × 1000 px square. Uploading a new image replaces the current image.</p>
          </div>
          <div className="field">
            <label htmlFor="edit-description">Description</label>
            <textarea id="edit-description" name="description" defaultValue={product.description} rows={5} maxLength={5000} />
          </div>
          <div className="field"><label htmlFor="edit-specifications">Technical specifications (JSON)</label><textarea id="edit-specifications" name="specifications" rows={5} defaultValue={JSON.stringify(product.specifications ?? {},null,2)} placeholder={'{"Resolution":"4MP","Lens":"2.8mm"}'}/><p className="note">Enter valid JSON key/value pairs. These appear in the public product details.</p></div>
          <div className="field"><label htmlFor="edit-features">Key features (one per line)</label><textarea id="edit-features" name="features" rows={4} defaultValue={(product.features ?? []).join("\n")}/></div>
          <div className="field"><label htmlFor="edit-compatibility">Compatibility notes</label><textarea id="edit-compatibility" name="compatibility_notes" rows={2} defaultValue={product.compatibility_notes ?? ""}/></div>
          <div className="field"><label htmlFor="edit-warranty">Warranty information</label><input id="edit-warranty" name="warranty_text" maxLength={500} defaultValue={product.warranty_text ?? ""}/></div>
          <div className="field">
            <label htmlFor="edit-price">Selling price (NGN)</label>
            <input id="edit-price" name="price" type="number" min="0" step="0.01" defaultValue={product.price ?? ""} placeholder="Leave blank for quote" />
          </div>
          <div className="field">
            <label htmlFor="edit-compare-price">Old price / crossed-out price (optional)</label>
            <input id="edit-compare-price" name="compare_at_price" type="number" min="0" step="0.01" defaultValue={product.compare_at_price ?? ""} placeholder="Must be higher than selling price" />
          </div>
          <div className="field">
            <label htmlFor="edit-stock">Available stock</label>
            <input id="edit-stock" name="stock" type="number" min="0" step="1" defaultValue={stockQuantity} required />
            <p className="note">This quantity is managed privately and is not shown to public visitors.</p>
          </div>
          <div className="field">
            <label htmlFor="edit-status">Publishing status</label>
            <select id="edit-status" name="status" defaultValue={product.status}>
              <option value="draft">Draft</option>
              <option value="active">Published</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <button className="button" type="submit">Save product changes</button>
        </form>
      </div>
    </section>
  );
}
