"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

type Category = { title: string; text: string; slug: string; imageUrl: string | null };

export function CategoryCarousel({ categories }: { categories: Category[] }) {
  const railRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const node = railRef.current;
    if (!node || categories.length < 2) return;
    let frame = 0;
    let previousTime = 0;
    const speed = 42;

    const animate = (time: number) => {
      if (!previousTime) previousTime = time;
      const elapsed = Math.min((time - previousTime) / 1000, 0.05);
      previousTime = time;
      if (!pausedRef.current) {
        const group = node.querySelector(".category-carousel-group") as HTMLElement | null;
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
  }, [categories.length]);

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
    const group = node.querySelector(".category-carousel-group") as HTMLElement | null;
    const loopWidth = group?.offsetWidth ?? 0;
    if (loopWidth > 0 && node.scrollLeft >= loopWidth) {
      node.scrollLeft -= loopWidth;
    } else if (loopWidth > 0 && node.scrollLeft < 0) {
      node.scrollLeft += loopWidth;
    }
    resumeAfterManualScroll();
  };
  return (
    <div
      ref={railRef}
      className="category-carousel-scroll"
      aria-label="Browse product categories"
      onPointerDown={pauseForManualScroll}
      onPointerUp={resumeAfterManualScroll}
      onPointerCancel={resumeAfterManualScroll}
      onScroll={(event) => handleManualScroll(event.currentTarget)}
      onWheel={(event) => {
        pauseForManualScroll();
        resumeAfterManualScroll();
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
