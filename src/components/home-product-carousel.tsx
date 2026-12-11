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
  const viewport = useRef<HTMLDivElement>(null);
  const firstGroup = useRef<HTMLDivElement>(null);
  const pauseUntil = useRef(0);
  const dragging = useRef(false);

  useEffect(() => {
    const node = viewport.current;
    if (
      !node ||
      !firstGroup.current ||
      products.length < 2 ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    let frame = 0;
    let previousTime = 0;
    const speed = 13; // pixels per second: deliberately slow and steady

    const tick = (time: number) => {
      if (previousTime && time > pauseUntil.current && !dragging.current) {
        const group = firstGroup.current;
        const track = node.querySelector(".home-product-rail-track") as HTMLElement | null;
        if (group && track) {
          const groupStyle = window.getComputedStyle(group);
          const trackStyle = window.getComputedStyle(track);
          const loopWidth = group.getBoundingClientRect().width +
            (parseFloat(groupStyle.marginRight) || 0) +
            (parseFloat(trackStyle.columnGap) || 0);
          if (loopWidth > 0) {
            node.scrollLeft += ((time - previousTime) / 1000) * speed;
            if (node.scrollLeft >= loopWidth) node.scrollLeft %= loopWidth;
          }
        }
      }
      previousTime = time;
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [products.length]);

  const pause = () => {
    pauseUntil.current = performance.now() + 2600;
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
      <div
        ref={viewport}
        className="home-product-rail-scroll"
        onPointerDown={() => {
          dragging.current = true;
          pause();
        }}
        onPointerUp={() => {
          dragging.current = false;
          pause();
        }}
        onPointerCancel={() => {
          dragging.current = false;
          pause();
        }}
        onPointerEnter={pause}
        onPointerLeave={() => {
          dragging.current = false;
          pause();
        }}
        onWheel={(event) => {
          if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
            event.preventDefault();
            event.currentTarget.scrollLeft += event.deltaY;
            pause();
          }
        }}
      >
        <div className="home-product-rail-track">
          {Array.from({ length: 8 }, (_, groupIndex) => (
            <div
              className="home-product-rail-group"
              key={`product-group-${groupIndex}`}
              ref={groupIndex === 0 ? firstGroup : undefined}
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
