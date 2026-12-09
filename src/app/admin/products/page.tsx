import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { ProductAdminForm } from "@/components/product-admin-form";
import { updateProductStatus } from "./actions";

export const metadata: Metadata = { title: "Product management" };

type ProductRow = {
  id: string;
  name: string;
  slug: string;
  status: string;
  price: number | null;
  currency: string;
  created_at: string;
};

export default async function AdminProductsPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const query = await searchParams;
  const { db } = await requireAdmin();
  const [{ data: categories }, { data: products }] = await Promise.all([
    db.from("categories").select("id,name").eq("is_active", true).order("display_order"),
    db.from("products").select("id,name,slug,status,price,currency,created_at").order("created_at", { ascending: false }),
  ]);

  return (
    <section className="section">
      <div className="container">
        <div className="admin-heading">
          <div>
            <span className="eyebrow">CCTV Care administration</span>
            <h1>Product management</h1>
            <p className="note">Create catalogue entries and choose whether each product is published or kept as a draft.</p>
          </div>
          <Link className="button outline" href="/products">View public catalogue</Link>
        </div>

        {query.notice && <p className="note" role="status">{query.notice}</p>}
        <div className="admin-product-layout">
          <ProductAdminForm categories={categories ?? []} />
          <div className="admin-list">
            <h2>Products ({products?.length ?? 0})</h2>
            {!products?.length ? (
              <p className="note">No products have been added yet.</p>
            ) : (
              <div className="admin-product-list">
                {(products as ProductRow[]).map((product) => (
                  <article className="admin-product-row" key={product.id}>
                    <div>
                      <strong><Link href={`/admin/products/${product.id}`}>{product.name}</Link></strong>
                      <p className="note">/{product.slug} · {product.price === null ? "Price on request" : new Intl.NumberFormat("en-NG", { style: "currency", currency: product.currency }).format(product.price)}</p>
                    </div>
                    <div className="admin-product-actions"><span className={product.status === "active" ? "status-pill status-active" : "status-pill"}>{product.status}</span><form action={updateProductStatus}><input type="hidden" name="productId" value={product.id} /><input type="hidden" name="nextStatus" value={product.status === "active" ? "draft" : "active"} /><button className="text-link admin-status-button" type="submit">{product.status === "active" ? "Unpublish" : "Publish"}</button></form><form action={updateProductStatus}><input type="hidden" name="productId" value={product.id} /><input type="hidden" name="nextStatus" value="archived" /><button className="text-link admin-status-button" type="submit">Archive</button></form></div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
