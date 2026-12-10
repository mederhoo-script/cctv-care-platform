"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {ShoppingCart,X} from "lucide-react";
import {useCart} from "@/components/cart/cart-provider";
type PublicPromotionSettings={enabled:boolean;title:string;message:string;image_url:string|null;cta_label:string;cta_url:string;starts_at:string;ends_at:string};
export function StorefrontOverlays({promotion}:{promotion:PublicPromotionSettings|null}){
  const {itemCount}=useCart();
  const [showPromo,setShowPromo]=useState(false);
  useEffect(()=>{if(!promotion)return;try{if(sessionStorage.getItem("cctv-promo-dismissed"))return;}catch{}const timer=window.setTimeout(()=>setShowPromo(true),1800);return()=>window.clearTimeout(timer);},[promotion]);
  function closePromo(){setShowPromo(false);try{sessionStorage.setItem("cctv-promo-dismissed","1");}catch{}}
  return <>
    {itemCount>0&&<Link className="floating-cart" href="/cart" aria-label={`Open cart with ${itemCount} items`}><ShoppingCart size={21}/><span>View cart</span><b>{itemCount}</b></Link>}
    {showPromo&&promotion&&<div className="promo-backdrop" role="presentation" onClick={closePromo}><section className="promo-modal" role="dialog" aria-modal="true" aria-labelledby="promo-title" onClick={e=>e.stopPropagation()}><button className="promo-close" type="button" onClick={closePromo} aria-label="Close promotion"><X size={19}/></button>{promotion.image_url&&<img className="promo-image" src={promotion.image_url} alt=""/>}<div className="promo-copy"><span className="eyebrow">A CCTV Care special offer</span><h2 id="promo-title">{promotion.title}</h2><p>{promotion.message}</p><Link className="button" href={promotion.cta_url} onClick={closePromo}>{promotion.cta_label}</Link></div></section></div>}
  </>;
}