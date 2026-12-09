import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { saveAdminSettings } from "./actions";

export const metadata: Metadata = { title: "Settings | CCTV Care Admin" };
type Settings = Record<string, unknown>;
const record = (value: unknown): Settings => value && typeof value === "object" ? value as Settings : {};
const str = (value: unknown, fallback = "") => typeof value === "string" ? value : fallback;
const bool = (value: unknown, fallback = false) => typeof value === "boolean" ? value : fallback;

function Field({ label, name, value, type = "text", placeholder = "" }: {label:string;name:string;value:string;type?:React.HTMLInputTypeAttribute;placeholder?:string}) {
  return <label className="admin-setting-field">{label}<input name={name} type={type} defaultValue={value} placeholder={placeholder} /></label>;
}
function Toggle({label,name,checked}:{label:string;name:string;checked:boolean}) {
  return <label className="admin-setting-toggle"><input type="checkbox" name={name} defaultChecked={checked}/><span>{label}</span></label>;
}

export default async function AdminSettingsPage({searchParams}:{searchParams:Promise<{saved?:string}>}) {
  await requireAdmin();
  const query = await searchParams;
  const admin = createAdminClient();
  const {data, error} = await admin.from("site_settings").select("key,value").in("key", ["business","storefront","seo","homepage","payments"]);
  const settings = Object.fromEntries((data || []).map(row => [row.key, record(row.value)]));
  const business = settings.business || {};
  const brand = settings.brand || {};
  const storefront = settings.storefront || {};
  const homepage = settings.homepage || {};
  const payments = settings.payments || {};
  const seo = settings.seo || {};
  const homepage = settings.homepage || {};
  const {availablePaymentProviders, configuredDefaultPaymentProvider} = await import("@/lib/payments/providers");
  const providers = availablePaymentProviders();
  const defaultProvider = await configuredDefaultPaymentProvider();

  return <section className="section admin-settings-page"><div className="container">
    <div className="admin-heading"><div><span className="eyebrow">CCTV Care control centre</span><h1>Platform settings</h1><p className="note">Manage the public business details and storefront preferences from one place. Changes are saved to the platform settings store.</p></div><a className="button outline" href="/" target="_blank" rel="noreferrer">Preview website ↗</a></div>
    {query.saved && <p className="form-success" role="status">Your {query.saved} settings have been saved.</p>}
    {error && <p className="form-error">Settings could not be loaded. Apply migration 0018 and refresh.</p>}
    <div className="admin-settings-grid">
      <article className="card admin-settings-card">
        <div className="admin-settings-card-heading"><span className="settings-icon">01</span><div><h2>Business profile</h2><p>Business identity and the contact details customers see.</p></div></div>
        <form action={saveAdminSettings} className="admin-settings-form"><input type="hidden" name="settingsKey" value="business"/>
          <Field label="Business name" name="name" value={str(business.name,"CCTV Care")}/>
          <Field label="Tagline" name="tagline" value={str(business.tagline,"Making security smarter, more accessible and more reliable.")}/>
          <div className="admin-settings-two"><Field label="Phone number" name="phone" value={str(business.phone,"08052866049")} type="tel"/><Field label="WhatsApp number (country code)" name="whatsapp" value={str(business.whatsapp,"2348052866049")} /></div>
          <Field label="Business email" name="email" value={str(business.email)} type="email" placeholder="support@example.com"/>
          <Field label="Business address" name="address" value={str(business.address)} placeholder="Enter your verified business address"/>
          <Field label="Support hours" name="support_hours" value={str(business.support_hours)} placeholder="e.g. Monday–Saturday, 9am–5pm"/>
          <button className="button" type="submit">Save business profile</button>
        </form>
      </article>
      <article className="card admin-settings-card">
        <div className="admin-settings-card-heading"><span className="settings-icon">02</span><div><h2>Brand & appearance</h2><p>Set the core colours used across buttons, headings and site surfaces.</p></div></div>
        <form action={saveAdminSettings} className="admin-settings-form"><input type="hidden" name="settingsKey" value="brand"/>
          <div className="admin-settings-two"><Field label="Primary colour" name="primary" type="color" value={str(brand.primary,"#071b35")}/><Field label="Accent colour" name="secondary" type="color" value={str(brand.secondary,"#1677e8")}/></div>
          <Field label="Soft background colour" name="background" type="color" value={str(brand.background,"#f5f8fc")}/>
          <p className="note">Use the colour picker to keep the site accessible and consistent. Changes apply across the public site after saving.</p>
          <button className="button" type="submit">Save brand appearance</button>
        </form>
      </article>
      <article className="card admin-settings-card">
        <div className="admin-settings-card-heading"><span className="settings-icon">03</span><div><h2>Storefront preferences</h2><p>Control the customer-facing catalogue defaults.</p></div></div>
        <form action={saveAdminSettings} className="admin-settings-form"><input type="hidden" name="settingsKey" value="storefront"/>
          <Toggle label="Show product prices when a price is available" name="show_prices" checked={bool(storefront.show_prices,true)}/>
          <Toggle label="Allow customers to create accounts" name="allow_customer_registration" checked={bool(storefront.allow_customer_registration,true)}/>
          <Toggle label="Treat products without a price as quote-only" name="quote_only_without_price" checked={bool(storefront.quote_only_without_price,true)}/>
          <p className="note">Online checkout currently processes NGN orders only. Account registration also depends on Supabase Auth settings; this switch controls the storefront navigation only.</p>
          <button className="button" type="submit">Save storefront preferences</button>
        </form>
      </article>
      <article className="card admin-settings-card">
        <div className="admin-settings-card-heading"><span className="settings-icon">04</span><div><h2>Homepage content</h2><p>Update the main message and customer-facing call-to-action labels.</p></div></div>
        <form action={saveAdminSettings} className="admin-settings-form"><input type="hidden" name="settingsKey" value="homepage"/>
          <Field label="Eyebrow text" name="eyebrow" value={str(homepage.eyebrow,"Surveillance technology & professional services")}/>
          <Field label="Main headline" name="title" value={str(homepage.title,"Your Trusted Partner for Smarter Security Solutions")}/>
          <label className="admin-setting-field">Hero description<textarea name="description" rows={3} defaultValue={str(homepage.description,"From the right surveillance equipment to professional installation and ongoing support, CCTV Care helps homes and businesses make confident security decisions.")}/></label>
          <div className="admin-settings-two"><Field label="Primary button label" name="primary_cta" value={str(homepage.primary_cta,"Shop surveillance products")}/><Field label="Secondary button label" name="secondary_cta" value={str(homepage.secondary_cta,"Request an assessment")}/></div>
          <button className="button" type="submit">Save homepage content</button>
        </form>
      </article>
      <article className="card admin-settings-card">
        <div className="admin-settings-card-heading"><span className="settings-icon">05</span><div><h2>Search & SEO</h2><p>Default metadata used to describe the website.</p></div></div>
        <form action={saveAdminSettings} className="admin-settings-form"><input type="hidden" name="settingsKey" value="seo"/>
          <Field label="Website title" name="title" value={str(seo.title,"CCTV Care | Smarter Security Solutions")}/>
          <label className="admin-setting-field">Meta description<textarea name="description" rows={3} defaultValue={str(seo.description,"Surveillance products, professional CCTV installation, security audits and ongoing support.")}/></label>
          <label className="admin-setting-field">Keywords<textarea name="keywords" rows={2} defaultValue={str(seo.keywords,"CCTV, security cameras, installation, surveillance")}/></label>
          <button className="button" type="submit">Save SEO settings</button>
        </form>
      </article>
      <article className="card admin-settings-card">
        <div className="admin-settings-card-heading"><span className="settings-icon">06</span><div><h2>Payment configuration</h2><p>Gateway credentials are kept in server environment variables, never in this settings form.</p></div></div>
        <form action={saveAdminSettings} className="admin-settings-form"><input type="hidden" name="settingsKey" value="payments"/>
          <label className="admin-setting-field">Default checkout gateway
            <select name="default_provider" defaultValue={str(payments.default_provider,defaultProvider)}>
              {providers.map(provider => <option key={provider} value={provider}>{provider[0].toUpperCase()+provider.slice(1)}</option>)}
            </select>
          </label>
          <button className="button" type="submit" disabled={!providers.length}>Save payment preference</button>
        </form>
        <div className="admin-provider-list">
          {(["paystack","flutterwave","monnify"] as const).map(provider => <div className="admin-provider-row" key={provider}><div><strong>{provider[0].toUpperCase()+provider.slice(1)}</strong><small>{provider===defaultProvider ? "Environment fallback" : "Available gateway"}</small></div><span className={providers.includes(provider)?"status-pill status-active":"status-pill"}>{providers.includes(provider)?"Credentials detected":"Not configured"}</span></div>)}
        </div>
        <p className="note">Only gateways with valid server credentials can be selected. Add or rotate API keys in your hosting environment and redeploy. Configure webhook URLs in each provider dashboard. Never paste secret keys here.</p>
      </article>
      <article className="card admin-settings-card">
        <div className="admin-settings-card-heading"><span className="settings-icon">07</span><div><h2>Delivery & fulfilment</h2><p>Manage the rates customers pay at checkout and shipment tracking.</p></div></div>
        <p>Delivery pricing is configured by state or city. Customers receive the matching rate automatically during checkout.</p><a className="button outline" href="/admin/shipping">Manage delivery rates</a>
        <p className="note">Courier booking is not connected. Staff can record carrier and tracking details after dispatch.</p>
      </article>
      <article className="card admin-settings-card">
        <div className="admin-settings-card-heading"><span className="settings-icon">08</span><div><h2>Notifications & operations</h2><p>Check the server-side services used for customer communications.</p></div></div>
        <div className="admin-provider-list">
          <div className="admin-provider-row"><div><strong>Order email</strong><small>Resend integration</small></div><span className={process.env.RESEND_API_KEY&&process.env.EMAIL_FROM?"status-pill status-active":"status-pill"}>{process.env.RESEND_API_KEY&&process.env.EMAIL_FROM?"Environment configured":"Not configured"}</span></div>
          <div className="admin-provider-row"><div><strong>Abandoned order cleanup</strong><small>Supabase pg_cron</small></div><span className="status-pill">Check Supabase Cron dashboard</span></div>
        </div>
        <p className="note">Email credentials and scheduled database jobs are infrastructure settings. Follow the production readiness guide to configure them securely.</p><a className="text-link" href="https://github.com/mederhoo-script/cctv-care-platform/blob/main/docs/PRODUCTION-READINESS.md" target="_blank" rel="noreferrer">Open production setup guide ↗</a>
      </article>
    </div>
    <p className="admin-settings-footnote">Security note: payment secrets, Supabase service-role keys and email API keys are intentionally excluded from editable database settings.</p>
  </div></section>;
}
