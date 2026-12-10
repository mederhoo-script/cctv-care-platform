"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Camera, Search, SlidersHorizontal, ArrowUpRight, Tag } from "lucide-react";
import { AddToCartButton } from "@/components/cart/cart-controls";

type Product = {
  id: string;
  name: string;
  slug: string;
  description: string;
  brand: string | null;
  price: number | null;
  compare_at_price: number | null;
  currency: string;
  imageUrl: string | null;
  is_featured: boolean;
  category_id: string | null;
  categoryName: string;
};

type Category = { id: string; name: string; slug: string };

function money(value: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-NG", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
  } catch {
    return `${currency} ${value.toLocaleString("en-NG")}`;
  }
}

export function ProductsCatalogue({ products, categories, initialCategoryId = "all", showPrices = true }: { products: Product[]; categories: Category[]; initialCategoryId?: string; showPrices?: boolean }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState(initialCategoryId);
  const [sort, setSort] = useState("featured");

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const result = products.filter((product) => {
      const matchesCategory = category === "all" || product.category_id === category;
      const haystack = [product.name, product.description, product.brand ?? "", product.categoryName].join(" ").toLowerCase();
      return matchesCategory && (!term || haystack.includes(term));
    });
    return result.sort((a, b) => {
      if (sort === "price-low") return (a.price ?? Number.MAX_SAFE_INTEGER) - (b.price ?? Number.MAX_SAFE_INTEGER);
      if (sort === "price-high") return (b.price ?? -1) - (a.price ?? -1);
      if (sort === "name") return a.name.localeCompare(b.name);
      return Number(b.is_featured) - Number(a.is_featured);
    });
  }, [products, search, category, sort]);

  return (
    <>
      <div className="catalogue-toolbar marketplace-toolbar">
        <label className="catalogue-search"><Search size={18} aria-hidden="true" /><span className="sr-only">Search products</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search cameras, recorders, storage..." /></label>
        <label className="catalogue-select"><SlidersHorizontal size={17} aria-hidden="true" /><span className="sr-only">Filter by category</span><select value={category} onChange={(event) => setCategory(event.target.value)}><option value="all">All categories</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label className="catalogue-select"><span className="sr-only">Sort products</span><select value={sort} onChange={(event) => setSort(event.target.value)}><option value="featured">Featured first</option>{showPrices && <><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></>}<option value="name">Name: A to Z</option></select></label>
      </div>
      <div className="catalogue-category-tabs" aria-label="Product categories">
        <button type="button" className={category === "all" ? "active" : ""} onClick={() => setCategory("all")}>All products</button>
        {categories.map((item) => <button type="button" key={item.id} className={category === item.id ? "active" : ""} onClick={() => setCategory(item.id)}>{item.name}</button>)}
      </div>
      <div className="catalogue-results-row"><div className="catalogue-count" aria-live="polite">{filtered.length} {filtered.length === 1 ? "product" : "products"}</div><span>Tap a product to view full details</span></div>
      {filtered.length ? (
        <div className="product-grid marketplace-product-grid">
          {filtered.map((product) => {
            const hasDiscount = product.price !== null && product.compare_at_price !== null && product.compare_at_price > product.price;
            const discount = hasDiscount ? Math.round((1 - product.price! / product.compare_at_price!) * 100) : 0;
            const detailsUrl = `/products/${product.slug}`;
            return (
              <article className="product-card marketplace-product-card" key={product.id}>
                <Link className="marketplace-product-image-link" href={detailsUrl} aria-label={`View ${product.name} details`}>
                  <div className={product.imageUrl ? "product-image marketplace-product-image" : "product-image product-image-placeholder marketplace-product-image"} style={product.imageUrl ? { backgroundImage: `url("${product.imageUrl}")` } : undefined} role={product.imageUrl ? "img" : undefined} aria-label={product.imageUrl ? product.name : undefined}>{!product.imageUrl && <Camera size={42} />}</div>
                  {hasDiscount && <span className="marketplace-discount"><Tag size={11} /> {discount}% OFF</span>}
                  {product.is_featured && <span className="marketplace-featured">Featured</span>}
                </Link>
                <div className="product-card-body marketplace-product-body">
                  {product.brand && <span className="marketplace-brand">{product.brand}</span>}
                  <h3><Link href={detailsUrl}>{product.name}</Link></h3>
                  <p className="marketplace-product-description">{product.description}</p>
                  <div className="marketplace-price-block">
                    <strong>{!showPrices ? "Contact for price" : product.price === null ? "Request a quote" : money(product.price, product.currency)}</strong>
                    {hasDiscount && <del>{money(product.compare_at_price!, product.currency)}</del>}
                  </div>
                  {product.categoryName && <span className="marketplace-category-name">{product.categoryName}</span>}
                  <div className="marketplace-card-actions">
                    <AddToCartButton compact product={{ id: product.id, slug: product.slug, name: product.name, price: product.price, currency: product.currency, imageUrl: product.imageUrl }} />
                    <Link className="marketplace-details-link" href={detailsUrl}>View details <ArrowUpRight size={14} /></Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="catalogue-empty"><Camera size={30} /><h3>No matching products</h3><p>Try another search term or choose a different category.</p><button className="button" type="button" onClick={() => { setSearch(""); setCategory("all"); setSort("featured"); }}>Clear filters</button></div>
      )}
    </>
  );
}
