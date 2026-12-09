import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ProfileForm } from "@/components/profile-form";

export default async function AccountPage() {
  const db = await createClient();
  if (!db) redirect("/login?notice=Configure%20Supabase");

  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await db
    .from("profiles")
    .select("full_name,phone,business_name,business_type,business_location,role,approval_status")
    .eq("id", user.id)
    .maybeSingle();

  return (
    <section className="section">
      <div className="container content">
        <span className="eyebrow">Customer account</span>
        <h1>Welcome{profile?.full_name ? ", " + profile.full_name : ""}</h1>
        <p>Signed in as {user.email}</p>
        <p><Link className="text-link" href="/account/orders">View my orders</Link></p>
        <div className="card">
          <strong>Account type:</strong> {profile?.role || "retail"}<br />
          <strong>Trade approval:</strong> {profile?.approval_status || "not applicable"}
          <p className="note">Trade account permissions remain restricted until reviewed and approved by CCTV Care.</p>
        </div>
        {profile?.role === "admin" && (
          <div className="account-admin-links"><Link className="button" href="/admin/settings">Platform settings</Link><Link className="button outline" href="/admin/products">Manage products</Link><Link className="button outline" href="/admin/enquiries">Customer enquiries</Link><Link className="button outline" href="/admin/orders">Customer orders</Link><Link className="button outline" href="/admin/shipping">Delivery rates</Link></div>
        )}
        <ProfileForm profile={profile} />
        <form action="/auth/signout" method="post" style={{ marginTop: 20 }}>
          <button className="button outline">Sign out</button>
        </form>
      </div>
    </section>
  );
}
