"use client";

import Link from "next/link";
import {useEffect,useRef} from "react";
import {Camera,ArrowUpRight,Tag} from "lucide-react";
import {AddToCartButton} from "@/components/cart/cart-controls";

type Product={id:string;name:string;slug:string;description:string;price:number|null;compare_at_price:number|null;currency:string;imageUrl:string|null};
function money(value:number,currency:string){try{return new Intl.NumberFormat("en-NG",{style:"currency",currency,maximumFractionDigits:0}).format(value)}catch{return currency+" "+value.toLocaleString("en-NG")}}
export function HomeProductCarousel({products,showPrices=true}:{products:Product[];showPrices?:boolean}){
 const viewport=useRef<HTMLDivElement>(null);const pauseUntil=useRef(0);
 useEffect(()=>{const node=viewport.current;if(!node||products.length<2||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;let frame=0;const tick=(time:number)=>{if(time>pauseUntil.current){const end=node.scrollWidth-node.clientWidth;if(end>0){node.scrollLeft+=0.28;if(node.scrollLeft>=end-1)node.scrollLeft=0;}}frame=requestAnimationFrame(tick)};frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame)},[products.length]);
 const pause=()=>{pauseUntil.current=performance.now()+3200};
 return <section className="home-product-rail" aria-label="Featured products"><div className="home-product-rail-heading"><div><span className="eyebrow">Shop our collection</span><h2>Popular products</h2></div><Link href="/products">View all products <ArrowUpRight size={14}/></Link></div><div ref={viewport} className="home-product-rail-scroll" onPointerDown={pause} onPointerUp={pause} onPointerEnter={pause} onWheel={e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){e.preventDefault();e.currentTarget.scrollLeft+=e.deltaY;pause()}}}><div className="home-product-rail-track">{products.map(p=>{const sale=p.price!==null&&p.compare_at_price!==null&&p.compare_at_price>p.price;return <article className="home-rail-product" key={p.id}><Link href={"/products/"+p.slug} className="home-rail-image" aria-label={"View "+p.name}>{p.imageUrl?<img src={p.imageUrl} alt={p.name} loading="lazy"/>:<Camera size={32}/ >}{sale&&<span><Tag size={10}/> Sale</span>}</Link><div className="home-rail-copy"><Link href={"/products/"+p.slug} className="home-rail-name">{p.name}</Link>{showPrices&&<div className="home-rail-price">{p.price===null?<small>Request a quote</small>:<><strong>{money(p.price,p.currency)}</strong>{sale&&<del>{money(p.compare_at_price!,p.currency)}</del>}</>}</div>}<AddToCartButton compact product={{id:p.id,slug:p.slug,name:p.name,price:p.price,currency:p.currency,imageUrl:p.imageUrl}}/></div></article>})}</div></div></section>
}
