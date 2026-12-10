"use client";
import Link from "next/link";
type Category={title:string;text:string;slug:string;imageUrl:string|null};
export function CategoryCarousel({categories}:{categories:Category[]}){
  const items=categories.length>1?[...categories,...categories]:categories;
  return <div className="category-marquee" aria-label="Browse product categories">
    <div className="category-marquee-track">{items.map((item,index)=><Link className="category-photo-card" href={"/products?category="+encodeURIComponent(item.slug)} key={item.slug+"-"+index}>
      {item.imageUrl?<img src={item.imageUrl} alt="" loading="lazy"/>:<div className="category-photo-placeholder"/>}
      <span className="category-photo-shade"/><span className="category-photo-copy"><strong>{item.title}</strong><small>{item.text}</small><b>Browse category →</b></span>
    </Link>)}</div>
  </div>;
}