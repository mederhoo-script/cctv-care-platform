"use client";

import Link from "next/link";
import { useRef } from "react";

type Category = { title: string; text: string; slug: string; imageUrl: string | null };

export function CategoryCarousel({ categories }: { categories: Category[] }) {
  const manualTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const beginManualScroll = (node: HTMLDivElement) => {
    node.classList.add("is-manually-scrolling");
    if (manualTimer.current) clearTimeout(manualTimer.current);
    const firstGroup = node.querySelector(false ? ".home-product-rail-group" : ".category-carousel-group") as HTMLElement | null;
    const loopWidth = firstGroup?.offsetWidth ?? 0;
    if (loopWidth > 0 && (node.scrollLeft < loopWidth * 0.5 || node.scrollLeft > loopWidth * 1.5)) {
      node.scrollLeft = loopWidth;
    }
  };
  const keepManualLoop = (node: HTMLDivElement) => {
    if (!node.classList.contains("is-manually-scrolling")) return;
    const firstGroup = node.querySelector(false ? ".home-product-rail-group" : ".category-carousel-group") as HTMLElement | null;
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
  return (
    <div
      className="category-carousel-scroll"
      aria-label="Browse product categories"
      onPointerDown={(event) => beginManualScroll(event.currentTarget)}
      onPointerUp={(event) => keepManualLoop(event.currentTarget)}
      onPointerCancel={(event) => keepManualLoop(event.currentTarget)}
      onScroll={(event) => keepManualLoop(event.currentTarget)}
      onWheel={(event) => {
        if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
          event.preventDefault();
          event.currentTarget.scrollLeft += event.deltaY;
        }
      }}
    >
      <div className="category-carousel-track">
        {[0, 1].map((copy) => (
          <div className="category-carousel-group" key={copy} aria-hidden={copy === 1}>
            {categories.map((item, index) => (
              <Link
                className="category-photo-card"
                href={"/products?category=" + encodeURIComponent(item.slug)}
                key={item.slug + "-" + copy + "-" + index}
                tabIndex={copy === 1 ? -1 : 0}
              >
                {item.imageUrl ? (
                  <img src={item.imageUrl} alt={copy === 1 ? "" : item.title} loading="lazy" />
                ) : (
                  <div className="category-photo-placeholder"><span>{item.title}</span></div>
                )}
                <span className="category-photo-shade" />
                <span className="category-photo-copy">
                  <strong>{item.title}</strong>
                  <small>{item.text}</small>
                  <b>Browse category →</b>
                </span>
              </Link>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
