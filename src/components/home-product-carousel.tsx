"use client";

import Link from "next/link";
import { useRef } from "react";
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
  const manualTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const beginManualScroll = (node: HTMLDivElement) => {
    node.classList.add("is-manually-scrolling");
    if (manualTimer.current) clearTimeout(manualTimer.current);
    const firstGroup = node.querySelector(true ? ".home-product-rail-group" : ".category-carousel-group") as HTMLElement | null;
    const loopWidth = firstGroup?.offsetWidth ?? 0;
    if (loopWidth > 0 && (node.scrollLeft < loopWidth * 0.5 || node.scrollLeft > loopWidth * 1.5)) {
      node.scrollLeft = loopWidth;
    }
  };
  const keepManualLoop = (node: HTMLDivElement) => {
    if (!node.classList.contains("is-manually-scrolling")) return;
    const firstGroup = node.querySelector(true ? ".home-product-rail-group" : ".category-carousel-group") as HTMLElement | null;
    const loopWidth = firstGroup?.offsetWidth ?? 0;
    if (!loopWidth) return;
    if (node.scrollLeft < loopWidth * 0.5) node.scrollLeft += loopWidth;
    else if (node.scrollLeft > loopWidth * 1.5) node.scrollLeft -= loopWidth;
    if (manualTimer.current) clearTimeout(manualTimer.current);
    manualTimer.current = setTimeout(() => {
      node.scrollLeft = 0;
      node.classList.remove("is-manually-scrolling");
    }, 1800);
  };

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
      <div className="home-product-rail-scroll" aria-label="Featured products" onPointerDown={(event) => beginManualScroll(event.currentTarget)} onPointerUp={(event) => keepManualLoop(event.currentTarget)} onPointerCancel={(event) => keepManualLoop(event.currentTarget)} onScroll={(event) => keepManualLoop(event.currentTarget)} onWheel={(event) => {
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
