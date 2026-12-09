import type { Metadata } from "next";
import { Camera, HardDrive, Network, Cable, Zap, Shield, Video, Radio } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { ProductsCatalogue } from "@/components/products-catalogue";

export const metadata: Metadata = { title: "Surveillance Products" };

const fallbackCategories = [
  ["CCTV & IP cameras", "IP, analogue and network camera options.", Camera],
  ["Wireless & solar cameras", "Wireless and solar camera options.", Radio],
  ["DVR & NVR systems", "Video recording and management.", Video],
  ["Storage drives", "Storage for surveillance footage.", HardDrive],
  ["Cables & connectivity", "Network and installation cabling.", Cable],
  ["Power backup", "Power accessories.", Zap],
  ["Monitoring equipment", "Screens and viewing accessories.", Network],
  ["Security accessories", "Mounting and supporting equipment.", Shield],
] as const;

type Category = { id: string; name: string; slug: string };
type ProductRow = {
  id: string;
  name: string;
  slug: string;
  description: string;
  brand: string | null;
  price: number | null;
  currency: string;
  image_path: string | null;
  is_featured: boolean;
  category_id: string | null;
};

export default async function ProductsPage() {
  const db = await createClient();
  let products: ProductRow[] = [];
  let categories: Category[] = [];

  if (db) {
    const [productResult, categoryResult] = await Promise.all([
      db.from("products")
        .select("id,name,slug,description,brand,price,currency,image_path,is_featured,category_id")
        .eq("status", "active")
        .order("is_featured", { ascending: false })
        .order("created_at", { ascending: false }),
      db.from("categories")
        .select("id,name,slug")
        .eq("is_active", true)
        .order("display_order", { ascending: true }),
    ]);
    products = (productResult.data ?? []) as ProductRow[];
    categories = (categoryResult.data ?? []) as Category[];
  }

  const categoryNames = new Map(categories.map((item) => [item.id, item.name]));
  const catalogueProducts = products.map((product) => ({
    ...product,
    imageUrl: product.image_path && db
      ? db.storage.from("product-media").getPublicUrl(product.image_path).data.publicUrl
      : null,
    categoryName: product.category_id ? categoryNames.get(product.category_id) ?? "" : "",
  }));

  return (
    <>
      <section className="pagehero">
        <div className="container">
          <span className="eyebrow">Product catalogue</span>
          <h1>Surveillance equipment for smarter security</h1>
          <p>Explore surveillance products and essential system components. Product prices and availability are shown when confirmed in the live catalogue.</p>
        </div>
      </section>
      <section className="section">
        <div className="container">
          {catalogueProducts.length > 0 ? (
            <>
              <div className="heading">
                <h2>Find the right equipment</h2>
                <p>Search the catalogue, narrow it by category or sort by price. Contact our team to confirm compatibility, stock and delivery before ordering.</p>
              </div>
              <ProductsCatalogue products={catalogueProducts} categories={categories} />
            </>
          ) : (
            <>
              <div className="heading">
                <h2>Browse product categories</h2>
                <p>Ask our team about compatibility, coverage and choosing the right equipment.</p>
              </div>
              <div className="categories">
                {fallbackCategories.map(([title, description, Icon]) => (
                  <article className="card" key={title}>
                    <div className="ico"><Icon /></div>
                    <h3>{title}</h3>
                    <p>{description}</p>
                    <span className="note">Catalogue setup in progress</span>
                  </article>
                ))}
              </div>
              <p className="note">Confirmed products, availability, warranty details and prices will appear here after the catalogue is configured.</p>
            </>
          )}
        </div>
      </section>
    </>
  );
}
