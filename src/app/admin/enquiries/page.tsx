import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { updateEnquiryStatus } from "./actions";

export const metadata: Metadata = { title: "Customer enquiries" };

type Enquiry = {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  service: string;
  message: string;
  status: "new" | "in_progress" | "resolved" | "spam";
  created_at: string;
};

export default async function AdminEnquiriesPage() {
  const { db } = await requireAdmin();
  const { data, error } = await db
    .from("contact_requests")
    .select("id,full_name,email,phone,service,message,status,created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  const enquiries = (data ?? []) as Enquiry[];

  return (
    <section className="section">
      <div className="container">
        <div className="admin-heading">
          <div>
            <span className="eyebrow">CCTV Care administration</span>
            <h1>Customer enquiries</h1>
            <p className="note">Review and update the latest 100 enquiries submitted through the website.</p>
          </div>
          <Link className="button outline" href="/account">Back to account</Link>
        </div>
        {error && <p className="note" role="alert">Enquiries could not be loaded. Confirm that migration 0005 has been applied.</p>}
        {!error && enquiries.length === 0 && <p className="note">There are no enquiries yet.</p>}
        <div className="enquiry-list">
          {enquiries.map((item) => (
            <article className="enquiry-card" key={item.id}>
              <div className="enquiry-topline">
                <div>
                  <h2>{item.full_name}</h2>
                  <p className="note">{item.service} · {new Date(item.created_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</p>
                </div>
                <span className={item.status === "new" ? "status-pill status-active" : "status-pill"}>{item.status.replace("_", " ")}</span>
              </div>
              <div className="enquiry-contact">
                <a href={`mailto:${item.email}`}>{item.email}</a>
                {item.phone && <a href={`tel:${item.phone}`}>{item.phone}</a>}
              </div>
              <p className="enquiry-message">{item.message}</p>
              <form action={updateEnquiryStatus} className="enquiry-status-form">
                <input type="hidden" name="enquiryId" value={item.id} />
                <label htmlFor={`status-${item.id}`}>Update status</label>
                <select id={`status-${item.id}`} name="status" defaultValue={item.status}>
                  <option value="new">New</option>
                  <option value="in_progress">In progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="spam">Spam</option>
                </select>
                <button className="button outline" type="submit">Save status</button>
              </form>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
