import Link from "next/link";
import { requireAdmin } from "@/lib/auth";

const links = [
  ["Overview", "/admin"],
  ["Settings", "/admin/settings"],
  ["Products", "/admin/products"],
  ["Categories", "/admin/categories"],
  ["Orders", "/admin/orders"],
  ["Delivery", "/admin/shipping"],
  ["Enquiries", "/admin/enquiries"],
] as const;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return <div className="admin-shell">
    <aside className="admin-sidebar">
      <div className="admin-sidebar-brand"><span className="eyebrow">CCTV CARE</span><strong>Control centre</strong><small>Store administration</small></div>
      <nav aria-label="Admin navigation">
        {links.map(([label, href]) => <Link href={href} key={href}>{label}</Link>)}
      </nav>
      <Link className="admin-view-site" href="/">← View website</Link>
    </aside>
    <div className="admin-main">{children}</div>
  </div>;
}
