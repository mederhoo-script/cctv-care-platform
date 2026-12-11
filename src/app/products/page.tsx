import type { Metadata } from "next";
import Link from "next/link";
import { Camera, HardDrive, Network, Cable, Zap, Shield, Video, Radio } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { ProductsCatalogue } from "@/components/products-catalogue";
import { getPublicStorefrontSettings } from "@/lib/site-settings";

export const metadata: Metadata = { title: "Surveillance Products" };

const fallbackCategories = [
  ["CCTV & IP cameras", "IP, analogue and network camera options.", "cctv-ip-cameras", Camera],
  ["Wireless & solar cameras", "Wireless and solar camera options.", "wireless-solar-cameras", Radio],
  ["DVR & NVR systems", "Video recording and management.", "dvr-nvr-systems", Video],
  ["Storage drives", "Storage for surveillance footage.", "storage-drives", HardDrive],
  ["Cables & connectivity", "Network and installation cabling.", "cables-connectivity", Cable],
  ["Power backup", "Power accessories.", "power-backup", Zap],
  ["Monitoring equipment", "Screens and viewing accessories.", "monitoring-equipment", Network],
  ["Security accessories", "Mounting and supporting equipment.", "security-accessories", Shield],
] as const;

type Category = { id: string; name: string; slug: string; description?: string | null; image_path?:string|null };
type ProductRow = {
  id: string; name: string; slug: string; description: string; brand: string | null;
  price: number | null; compare_at_price:number|null; currency: string; image_path: string | null;
  is_featured: boolean; category_id: string | null;
};

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const [query, storefront] = await Promise.all([searchParams, getPublicStorefrontSettings()]);
  const db = await createClient();
  let products: ProductRow[] = [];
  let categories: Category[] = [];

  let canManageProducts = false;
  if (db) {
    const { data: authData } = await db.auth.getUser();
    if (authData.user) {
      const { data: profile } = await db.from("profiles").select("role").eq("id", authData.user.id).maybeSingle();
      canManageProducts = profile?.role === "admin" || profile?.role === "staff";
    }
    const [productResult, categoryResult] = await Promise.all([
      db.from("products").select("id,name,slug,description,brand,price,compare_at_price,currency,image_path,is_featured,category_id")
        .eq("status", "active").order("is_featured", { ascending: false }).order("created_at", { ascending: false }),
      db.from("categories").select("id,name,slug,description,image_path").eq("is_active", true).order("display_order", { ascending: true }),
    ]);
    products = (productResult.data ?? []) as ProductRow[];
    categories = (categoryResult.data ?? []) as Category[];
  }

  const selectedCategory = categories.find((item) => item.slug === query.category);
  const categoryNames = new Map(categories.map((item) => [item.id, item.name]));
  const catalogueProducts = products.map((product) => ({
    ...product,
    imageUrl: product.image_path && db ? db.storage.from("product-media").getPublicUrl(product.image_path).data.publicUrl : null,
    categoryName: product.category_id ? categoryNames.get(product.category_id) ?? "" : "",
  }));

  return (
    <>
      <section className="pagehero image-pagehero pagehero-products">
        <div className="container products-hero-content">
          <span className="eyebrow">CCTV Care Store</span>
          <h1>Shop security products</h1>
          <p>Explore cameras, recording systems and accessories.</p>
          {canManageProducts && <Link className="products-manage-link" href="/admin/products">Manage catalogue <span aria-hidden="true">→</span></Link>}
        </div>
      </section>
      <section className={`products-page-shell ${catalogueProducts.length > 0 ? "has-products" : "is-empty"}`}><div className="container">
        {catalogueProducts.length > 0 ? (
          <>
            <div className="heading"><h2>{selectedCategory ? selectedCategory.name : "Find the right equipment"}</h2>
              <p>Search the catalogue, narrow it by category or sort by price. Contact our team to confirm compatibility, stock and delivery before ordering.</p></div>
            <ProductsCatalogue key={selectedCategory?.id ?? "all"} products={catalogueProducts} categories={categories} initialCategoryId={selectedCategory?.id ?? "all"} showPrices={storefront.show_prices} />
          </>
        ) : (
          <>
            <div className="heading"><h2>{selectedCategory ? selectedCategory.name : "Browse product categories"}</h2>
              <p>Choose a category to browse its products. If you need help selecting equipment, our team can guide you.</p></div>
            <div className="categories">
              {categories.length > 0 ? categories.map((category, index) => {
                const Icon = fallbackCategories[index % fallbackCategories.length][3];
                return <Link className="card category-card-link" href={`/products?category=${encodeURIComponent(category.slug)}`} key={category.id}>
                  {category.image_path&&db?<img className="catalogue-category-image" src={db.storage.from("product-media").getPublicUrl(category.image_path).data.publicUrl} alt="" loading="lazy"/>:<div className="ico"><Icon /></div>}<h3>{category.name}</h3>
                  <p>{category.description || "Explore products in this category."}</p><span className="text-link">Browse category →</span>
                </Link>;
              }) : fallbackCategories.map(([title, description, slug, Icon]) => (
                <Link className="card category-card-link" href={`/products?category=${slug}`} key={slug}>
                  <div className="ico"><Icon /></div><h3>{title}</h3><p>{description}</p><span className="text-link">Browse category →</span>
                </Link>
              ))}
            </div>
            <p className="note">There are no published products in this catalogue yet. {canManageProducts ? "Add your first product and publish it when its details are confirmed." : "Our catalogue is being updated. Contact CCTV Care if you need help choosing equipment."}</p>
            {canManageProducts && <Link className="button" href="/admin/products">Add your first product</Link>}
            <Link className="text-link" href="/contact">Need help choosing equipment? Contact CCTV Care →</Link>
          </>
        )}
      </div></section>
    </>
  );
}