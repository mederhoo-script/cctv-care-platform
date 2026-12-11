"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
type Category={title:string;text:string;slug:string;imageUrl:string|null};
export function CategoryCarousel({categories}:{categories:Category[]}){
  const viewport=useRef<HTMLDivElement>(null);
  const pauseUntil=useRef(0);
  useEffect(()=>{
    const node=viewport.current;
    if(!node||categories.length<2||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    let frame=0;
    const tick=(time:number)=>{
      if(time>pauseUntil.current){
        const midpoint=node.scrollWidth/2;
        if(midpoint>0){node.scrollLeft+=0.13;if(node.scrollLeft>=midpoint)node.scrollLeft-=midpoint;}
      }
      frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
    return()=>cancelAnimationFrame(frame);
  },[categories.length]);
  const pause=()=>{pauseUntil.current=performance.now()+2800;};
  return <div ref={viewport} className="category-carousel-scroll" aria-label="Browse product categories" onPointerDown={pause} onPointerUp={pause} onPointerEnter={pause} onWheel={event=>{if(Math.abs(event.deltaY)>Math.abs(event.deltaX)){event.preventDefault();event.currentTarget.scrollLeft+=event.deltaY;pause();}}}>
    <div className="category-carousel-track">{[0,1].map(copy=><div className="category-carousel-group" key={copy} aria-hidden={copy===1}>{categories.map((item,index)=><Link className="category-photo-card" href={"/products?category="+encodeURIComponent(item.slug)} key={item.slug+"-"+copy+"-"+index} tabIndex={copy===1?-1:0}>
      {item.imageUrl?<img src={item.imageUrl} alt={item.title} loading="lazy"/>:<div className="category-photo-placeholder"><span>{item.title}</span></div>}
      <span className="category-photo-shade"/><span className="category-photo-copy"><strong>{item.title}</strong><small>{item.text}</small><b>Browse category →</b></span>
    </Link>)}</div>)}</div>
  </div>;
}