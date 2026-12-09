import type { Metadata } from "next";
import Link from "next/link";
import { Camera, HardDrive, Network, Cable, Zap, Shield, Video, Radio } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Surveillance Products" };

const categories = [
  ["CCTV & IP cameras", "IP, analogue and network camera options.", Camera],
  ["Wireless & solar cameras", "Wireless and solar camera options.", Radio],
  ["DVR & NVR systems", "Video recording and management.", Video],
  ["Storage drives", "Storage for surveillance footage.", HardDrive],
  ["Cables & connectivity", "Network and installation cabling.", Cable],
  ["Power backup", "Power accessories.", Zap],
  ["Monitoring equipment", "Screens and viewing accessories.", Network],
  ["Security accessories", "Mounting and supporting equipment.", Shield],
] as const;

type Product = {
  id: string;
  name: string;
  slug: string;
  description: string;
  brand: string | null;
  price: number | null;
  currency: string;
  image_path: string | null;
  is_featured: boolean;
  product_variants: { stock_quantity: number }[];
};

function money(value: number, currency: string) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(value);
}

export default async function ProductsPage() {
  const db = await createClient();
  let products: Product[] = [];

  if (db) {
    const { data } = await db
      .from("products")
      .select("id,name,slug,description,brand,price,currency,image_path,is_featured,product_variants(stock_quantity)")
      .eq("status", "active")
      .order("is_featured", { ascending: false })
      .order("created_at", { ascending: false });

    products = (data ?? []) as Product[];
  }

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
          {products.length > 0 ? (
            <>
              <div className="heading">
                <h2>Available products</h2>
                <p>Contact our team to confirm compatibility, stock and delivery before ordering.</p>
              </div>
              <div className="product-grid">
                {products.map((product) => {
                  const stock = product.product_variants.reduce((sum, variant) => sum + variant.stock_quantity, 0);
                  const imageUrl = product.image_path && db
                    ? db.storage.from("product-media").getPublicUrl(product.image_path).data.publicUrl
                    : null;

                  return (
                    <article className="product-card" key={product.id}>
                      {imageUrl ? (
                        // Images are stored in the public product-media bucket.
                        <div className="product-image" style={{ backgroundImage: `url("${imageUrl}")` }} role="img" aria-label={product.name} />
                      ) : (
                        <div className="product-image product-image-placeholder"><Camera size={38} /></div>
                      )}
                      <div className="product-card-body">
                        {product.is_featured && <span className="product-tag">Featured</span>}
                        {product.brand && <span className="note">{product.brand}</span>}
                        <h3><Link href={`/products/${product.slug}`}>{product.name}</Link></h3>
                        <p>{product.description}</p>
                        <div className="product-meta">
                          <strong>{product.price === null ? "Request a quote" : money(product.price, product.currency)}</strong>
                          <span className="note">{stock > 0 ? "In stock" : "Check availability"}</span>
                        </div>
                        <Link className="text-link" href={`/contact?product=${encodeURIComponent(product.name)}`}>Enquire about this product ↗</Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <div className="heading">
                <h2>Browse product categories</h2>
                <p>Ask our team about compatibility, coverage and choosing the right equipment.</p>
              </div>
              <div className="categories">
                {categories.map(([title, description, Icon]) => (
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
