"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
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
  const railRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const node = railRef.current;
    if (!node || products.length < 2) return;
    let frame = 0;
    let previousTime = 0;
    const speed = 48;

    const animate = (time: number) => {
      if (!previousTime) previousTime = time;
      const elapsed = Math.min((time - previousTime) / 1000, 0.05);
      previousTime = time;
      if (!pausedRef.current) {
        const group = node.querySelector(".home-product-rail-group") as HTMLElement | null;
        const loopWidth = group?.offsetWidth ?? 0;
        if (loopWidth > 0) {
          node.scrollLeft += speed * elapsed;
          if (node.scrollLeft >= loopWidth) node.scrollLeft -= loopWidth;
        }
      }
      frame = requestAnimationFrame(animate);
    };

    frame = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(frame);
      if (resumeTimer.current) clearTimeout(resumeTimer.current);
    };
  }, [products.length]);

  const pauseForManualScroll = () => {
    pausedRef.current = true;
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
  };
  const resumeAfterManualScroll = () => {
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(() => {
      // Continue from the current position; do not reset the rail.
      pausedRef.current = false;
      resumeTimer.current = null;
    }, 750);
  };
  const handleManualScroll = (node: HTMLDivElement) => {
    if (!pausedRef.current) return;
    const group = node.querySelector(".home-product-rail-group") as HTMLElement | null;
    const loopWidth = group?.offsetWidth ?? 0;
    if (loopWidth > 0 && node.scrollLeft >= loopWidth) {
      node.scrollLeft -= loopWidth;
    } else if (loopWidth > 0 && node.scrollLeft < 0) {
      node.scrollLeft += loopWidth;
    }
    resumeAfterManualScroll();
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
      <div ref={railRef} className="home-product-rail-scroll" aria-label="Featured products" onPointerDown={pauseForManualScroll} onPointerUp={resumeAfterManualScroll} onPointerCancel={resumeAfterManualScroll} onScroll={(event) => handleManualScroll(event.currentTarget)} onWheel={(event) => {
        pauseForManualScroll();
        resumeAfterManualScroll();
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
