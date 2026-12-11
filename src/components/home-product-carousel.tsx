"use client";

import Link from "next/link";
import { Camera, ArrowUpRight, Tag } from "lucide-react";
import { AddToCartButton } from "@/components/cart/cart-controls";

type Product = {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number | null;
  compare_at_price: number | null;
  currency: string;
  imageUrl: string | null;
};

function money(value: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return currency + " " + value.toLocaleString("en-NG");
  }
}

export function HomeProductCarousel({
  products,
  showPrices = true,
}: {
  products: Product[];
  showPrices?: boolean;
}) {

  const renderProduct = (p: Product, duplicate = false) => {
    const sale =
      p.price !== null &&
      p.compare_at_price !== null &&
      p.compare_at_price > p.price;

    return (
      <article className="home-rail-product" key={(duplicate ? "clone-" : "") + p.id}>
        <Link
          href={"/products/" + p.slug}
          className="home-rail-image"
          aria-label={"View " + p.name}
          tabIndex={duplicate ? -1 : undefined}
        >
          {p.imageUrl ? (
            <img src={p.imageUrl} alt={duplicate ? "" : p.name} loading="lazy" />
          ) : (
            <Camera size={32} />
          )}
          {sale && (
            <span>
              <Tag size={10} /> Sale
            </span>
          )}
        </Link>
        <div className="home-rail-copy">
          <Link
            href={"/products/" + p.slug}
            className="home-rail-name"
            tabIndex={duplicate ? -1 : undefined}
          >
            {p.name}
          </Link>
          {showPrices && (
            <div className="home-rail-price">
              {p.price === null ? (
                <small>Request a quote</small>
              ) : (
                <>
                  <strong>{money(p.price, p.currency)}</strong>
                  {sale && <del>{money(p.compare_at_price!, p.currency)}</del>}
                </>
              )}
            </div>
          )}
          <AddToCartButton
            compact
            product={{
              id: p.id,
              slug: p.slug,
              name: p.name,
              price: p.price,
              currency: p.currency,
              imageUrl: p.imageUrl,
            }}
          />
        </div>
      </article>
    );
  };

  return (
    <section className="home-product-rail" aria-label="Featured products">
      <div className="home-product-rail-heading">
        <div>
          <span className="eyebrow">Shop our collection</span>
          <h2>Popular products</h2>
        </div>
        <Link href="/products">
          View all products <ArrowUpRight size={14} />
        </Link>
      </div>
      <div className="home-product-rail-scroll" aria-label="Featured products" onWheel={(event) => {
        if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
          event.preventDefault();
          event.currentTarget.scrollLeft += event.deltaY;
        }
      }}>
        <div className="home-product-rail-track">
          {Array.from({ length: 2 }, (_, groupIndex) => (
            <div
              className="home-product-rail-group"
              key={`product-group-${groupIndex}`}
              aria-hidden={groupIndex > 0 ? true : undefined}
            >
              {products.map((product) => renderProduct(product, groupIndex > 0))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
