"use client";

import Link from "next/link";

type Category = { title: string; text: string; slug: string; imageUrl: string | null };

export function CategoryCarousel({ categories }: { categories: Category[] }) {
  return (
    <div
      className="category-carousel-scroll"
      aria-label="Browse product categories"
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
