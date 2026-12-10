import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Camera, ArrowLeft } from "lucide-react";
import { AddToCartButton } from "@/components/cart/cart-controls";
import { createClient } from "@/lib/supabase/server";
import { getPublicStorefrontSettings } from "@/lib/site-settings";

type ProductDetail = {
  id: string;
  name: string;
  slug: string;
  description: string;
  brand: string | null;
  price: number | null;
  compare_at_price: number | null;
  currency: string;
  image_path: string | null;
  specifications: Record<string, string>;
  features: string[];
  compatibility_notes: string | null;
  warranty_text: string | null;
};

async function getProduct(slug: string) {
  const db = await createClient();
  if (!db) return null;
  const { data } = await db
    .from("products")
    .select("id,name,slug,description,brand,price,compare_at_price,currency,image_path,specifications,features,compatibility_notes,warranty_text")
    .eq("slug", slug)
    .eq("status", "active")
    .maybeSingle();
  return data ? { product: data as ProductDetail, db } : null;
}

function money(value: number, currency: string) {
  return new Intl.NumberFormat("en-NG", { style: "currency", currency, maximumFractionDigits: 2 }).format(value);
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const result = await getProduct(slug);
  if (!result) return { title: "Product not found" };
  return {
    title: result.product.name,
    description: result.product.description.slice(0, 160),
  };
}

export default async function ProductDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const result = await getProduct(slug);
  if (!result) notFound();

  const { product, db } = result;
  const storefront = await getPublicStorefrontSettings();
  const imageUrl = product.image_path
    ? db.storage.from("product-media").getPublicUrl(product.image_path).data.publicUrl
    : null;

  return (
    <section className="section">
      <div className="container">
        <Link className="text-link" href="/products"><ArrowLeft size={15} /> Back to products</Link>
        <div className="product-detail">
          {imageUrl ? (
            <div className="product-detail-image" style={{ backgroundImage: `url("${imageUrl}")` }} role="img" aria-label={product.name} />
          ) : (
            <div className="product-detail-image product-image-placeholder"><Camera size={54} /></div>
          )}
          <div>
            <span className="eyebrow">{product.brand || "CCTV Care product"}</span>
            <h1>{product.name}</h1>
            <p>{product.description}</p>
            <h2 className="product-detail-price">{!storefront.show_prices ? "Contact us for pricing" : product.price === null ? "Request a quote" : <>{money(product.price, product.currency)}{product.compare_at_price!==null&&product.compare_at_price>product.price&&<del className="product-old-price">{money(product.compare_at_price,product.currency)}</del>}</>}</h2>
            <p className="note">Please confirm current availability, compatibility and delivery with our team.</p>
            <div className="product-detail-actions"><AddToCartButton product={{ id: product.id, slug: product.slug, name: product.name, price: product.price, currency: product.currency, imageUrl }} /><Link className="button outline" href={`/contact?product=${encodeURIComponent(product.name)}`}>Enquire about this product</Link></div>
          </div>
        </div>

        {product.features?.length > 0 && (
          <div className="product-detail-section">
            <h2>Product features</h2>
            <ul>{product.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
          </div>
        )}
        {Object.keys(product.specifications || {}).length > 0 && (
          <div className="product-detail-section">
            <h2>Technical specifications</h2>
            <dl className="spec-list">
              {Object.entries(product.specifications).map(([key, value]) => (
                <div key={key}><dt>{key}</dt><dd>{String(value)}</dd></div>
              ))}
            </dl>
          </div>
        )}
        {(product.compatibility_notes || product.warranty_text) && (
          <div className="product-detail-section">
            {product.compatibility_notes && <><h2>Compatibility</h2><p>{product.compatibility_notes}</p></>}
            {product.warranty_text && <><h2>Warranty information</h2><p>{product.warranty_text}</p></>}
          </div>
        )}
      </div>
    </section>
  );
}
