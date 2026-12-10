"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Camera, Search, SlidersHorizontal } from "lucide-react";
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
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(value);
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
      <div className="catalogue-toolbar">
        <label className="catalogue-search">
          <Search size={18} aria-hidden="true" />
          <span className="sr-only">Search products</span>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search cameras, recorders, storage..." />
        </label>
        <label className="catalogue-select">
          <SlidersHorizontal size={17} aria-hidden="true" />
          <span className="sr-only">Filter by category</span>
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="all">All categories</option>
            {categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <label className="catalogue-select">
          <span className="sr-only">Sort products</span>
          <select value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="featured">Featured first</option>
            {showPrices && <><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></>}
            <option value="name">Name: A to Z</option>
          </select>
        </label>
      </div>
      <div className="catalogue-count" aria-live="polite">{filtered.length} {filtered.length === 1 ? "product" : "products"} found</div>
      {filtered.length ? (
        <div className="product-grid">
          {filtered.map((product) => (
            <article className="product-card" key={product.id}>
              {product.imageUrl ? (
                <Link className="product-image-link" href={`/products/${product.slug}`} aria-label={`View ${product.name} details`}><div className="product-image" style={{ backgroundImage: `url("${product.imageUrl}")` }} role="img" aria-label={product.name} /></Link>
              ) : (
                <Link className="product-image-link" href={`/products/${product.slug}`} aria-label={`View ${product.name} details`}><div className="product-image product-image-placeholder"><Camera size={38} /></div></Link>
              )}
              <div className="product-card-body">
                {product.is_featured && <span className="product-tag">Featured</span>}{product.price!==null&&product.compare_at_price!==null&&product.compare_at_price>product.price&&<span className="sale-tag">Special price</span>}
                {product.brand && <span className="note">{product.brand}</span>}
                <h3><Link href={`/products/${product.slug}`}>{product.name}</Link></h3>
                <p>{product.description}</p>
                <div className="product-meta">
                  <strong>{!showPrices ? "Contact us for pricing" : product.price === null ? "Request a quote" : <>{money(product.price, product.currency)}{product.compare_at_price!==null&&product.compare_at_price>product.price&&<del className="product-old-price">{money(product.compare_at_price,product.currency)}</del>}</>}</strong>
                  <span className="note">Check availability</span>
                </div>
                <div className="product-card-actions"><AddToCartButton compact product={{ id: product.id, slug: product.slug, name: product.name, price: product.price, currency: product.currency, imageUrl: product.imageUrl }} /><Link className="text-link" href={`/products/${product.slug}`}>View details ↗</Link><Link className="text-link" href={`/contact?product=${encodeURIComponent(product.name)}`}>Enquire ↗</Link></div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="catalogue-empty">
          <Camera size={30} />
          <h3>No matching products</h3>
          <p>Try another search term or choose a different category.</p>
          <button className="button" type="button" onClick={() => { setSearch(""); setCategory("all"); setSort("featured"); }}>Clear filters</button>
        </div>
      )}
    </>
  );
}
