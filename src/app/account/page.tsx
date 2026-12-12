import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ProfileForm } from "@/components/profile-form";

export const metadata = { title: "My account | CCTV Care" };

export default async function AccountPage() {
  const db = await createClient();
  if (!db) redirect("/login?notice=Account%20services%20are%20temporarily%20unavailable.%20Please%20try%20again%20later.");

  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await db
    .from("profiles")
    .select("full_name,phone,business_name,business_type,business_location,role,approval_status")
    .eq("id", user.id)
    .maybeSingle();

  const role = profile?.role || "retail";
  const isAdmin = role === "admin";
  const isTrade = role === "trade" || role === "distributor";

  return (
    <section className="section account-section">
      <div className="container account-container">
        <header className="account-welcome">
          <div>
            <span className="eyebrow">Customer account</span>
            <h1>Welcome{profile?.full_name ? `, ${profile.full_name}` : ""}</h1>
            <p>Signed in as <strong>{user.email}</strong></p>
          </div>
          <div className="account-welcome-actions">
            <Link className="button account-shopping-button" href="/products">Continue shopping</Link>
            <Link className="button outline account-orders-button" href="/account/orders">View my orders</Link>
          </div>
        </header>

        <div className="account-overview">
          <div className="account-status-card">
            <span className="account-card-label">Account type</span>
            <strong>{role.replaceAll("_", " ")}</strong>
            {isTrade && (
              <>
                <span className="account-card-label">Trade approval</span>
                <strong>{profile?.approval_status || "pending review"}</strong>
                {profile?.approval_status !== "approved" && <p className="note">Trade pricing and reseller permissions remain restricted until your application is reviewed and approved by CCTV Care.</p>}
              </>
            )}
            {isAdmin && <p className="note">Administrator access is enabled for this account.</p>}
            {!isAdmin && !isTrade && <p className="note">You can manage your contact details and review your orders from this page.</p>}
          </div>

          {isAdmin && (
            <nav className="account-admin-panel" aria-label="Administration">
              <div>
                <span className="eyebrow">Administration</span>
                <h2>Platform management</h2>
                <p>Manage the CCTV Care storefront and customer operations.</p>
              </div>
              <div className="account-admin-links">
                <Link className="button" href="/admin/settings">Platform settings</Link>
                <Link className="button outline" href="/admin/products">Manage products</Link>
                <Link className="button outline" href="/admin/enquiries">Customer enquiries</Link>
                <Link className="button outline" href="/admin/orders">Customer orders</Link>
                <Link className="button outline" href="/admin/shipping">Delivery rates</Link>
              </div>
            </nav>
          )}
        </div>

        <div className="account-profile-panel">
          <div className="account-profile-heading">
            <span className="eyebrow">Your information</span>
            <h2>Profile details</h2>
            <p>Keep your contact and business information up to date for orders and delivery.</p>
          </div>
          <ProfileForm profile={profile} />
        </div>

        <form action="/auth/signout" method="post" className="account-signout">
          <button className="button outline">Sign out</button>
        </form>
      </div>
    </section>
  );
}
