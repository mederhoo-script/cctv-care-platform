"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {createClient} from "@/lib/supabase/client";

type Profile={full_name:string|null;phone:string|null;business_name:string|null;business_type:string|null;business_location:string|null}|null;
export function ProfileForm({profile}:{profile:Profile}){
  const [fullName,setFullName]=useState(profile?.full_name??"");
  const [phone,setPhone]=useState(profile?.phone??"");
  const [businessName,setBusinessName]=useState(profile?.business_name??"");
  const [businessType,setBusinessType]=useState(profile?.business_type??"");
  const [businessLocation,setBusinessLocation]=useState(profile?.business_location??"");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const router=useRouter();
  async function save(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();setBusy(true);setMessage("");
    try{
      const db=createClient();
      const {data:{user}}=await db.auth.getUser();
      if(!user) throw new Error("Your session has expired. Please sign in again.");
      const {error}=await db.from("profiles").update({full_name:fullName.trim(),phone:phone.trim()||null,business_name:businessName.trim()||null,business_type:businessType.trim()||null,business_location:businessLocation.trim()||null,updated_at:new Date().toISOString()}).eq("id",user.id);
      if(error) throw error;
      setMessage("Profile updated successfully.");router.refresh();
    }catch(error){setMessage(error instanceof Error?error.message:"Unable to update your profile.");}
    finally{setBusy(false);}
  }
  return <form className="formbox" onSubmit={save} style={{marginTop:24}}>
    <h2>Profile details</h2>
    <div className="field"><label htmlFor="full-name">Full name</label><input id="full-name" value={fullName} onChange={e=>setFullName(e.target.value)} required maxLength={100}/></div>
    <div className="field"><label htmlFor="phone">Phone number</label><input id="phone" type="tel" value={phone} onChange={e=>setPhone(e.target.value)} maxLength={30}/></div>
    <div className="field"><label htmlFor="business-name">Business name (optional)</label><input id="business-name" value={businessName} onChange={e=>setBusinessName(e.target.value)} maxLength={150}/></div>
    <div className="field"><label htmlFor="business-type">Business type (optional)</label><input id="business-type" value={businessType} onChange={e=>setBusinessType(e.target.value)} maxLength={100}/></div>
    <div className="field"><label htmlFor="business-location">Business location (optional)</label><input id="business-location" value={businessLocation} onChange={e=>setBusinessLocation(e.target.value)} maxLength={150}/></div>
    {message&&<p className="note" role="status">{message}</p>}
    <button className="button" disabled={busy}>{busy?"Saving…":"Save profile"}</button>
  </form>;
}