import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { saveAdminSettings, savePaymentGateway, testPaymentGateway, saveVisualSettings, removePromotion } from "./actions";
import { paymentGatewayStatus } from "@/lib/payments/credentials";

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

export default async function AdminSettingsPage({searchParams}:{searchParams:Promise<{saved?:string;gatewayTest?:string;gatewaySave?:string;gatewayMessage?:string;gatewayTestMessage?:string}>}) {
  await requireAdmin();
  const query = await searchParams;
  const admin = createAdminClient();
  const {data, error} = await admin.from("site_settings").select("key,value").in("key", ["business","brand","storefront","seo","homepage","payments","promotion"]);
  const settings = Object.fromEntries((data || []).map(row => [row.key, record(row.value)]));
  const business = settings.business || {};
  const brand = settings.brand || {};
  const storefront = settings.storefront || {};
  const homepage = settings.homepage || {};
  const seo = settings.seo || {};
  const promotion = settings.promotion || {};
  const {availablePaymentProviders, configuredDefaultPaymentProvider} = await import("@/lib/payments/providers");
  const providers = await availablePaymentProviders();
  const gatewayStatuses = await paymentGatewayStatus();
  const defaultProvider = await configuredDefaultPaymentProvider();

  return <section className="section admin-settings-page"><div className="container">
    <div className="admin-heading"><div><span className="eyebrow">CCTV Care control centre</span><h1>Platform settings</h1><p className="note">Manage the public business details and storefront preferences from one place. Changes are saved to the platform settings store.</p></div><a className="button outline" href="/" target="_blank" rel="noreferrer">Preview website ↗</a></div>
    {query.saved && <p className="form-success" role="status">Your {query.saved} settings have been saved.</p>}
    {query.gatewaySave === "failed" && <p className="form-error" role="alert">{query.gatewayMessage || "Gateway settings could not be saved. Check the encryption key and apply migration 0020."}</p>}
    {query.gatewayTest?.startsWith("success-") && <p className="form-success" role="status">{query.gatewayTest.replace("success-","")} connection test passed.</p>}
    {query.gatewayTest?.startsWith("failed-") && <p className="form-error" role="alert">{query.gatewayTest.replace("failed-","")} connection test failed: {query.gatewayTestMessage || "Check the saved credentials and selected environment."}</p>}
    {error && <p className="form-error">Settings could not be loaded. Apply migrations 0018–0020 and refresh.</p>}
    <div className="admin-settings-grid"><article className="card admin-settings-card admin-visual-settings">
<div className="admin-settings-card-heading"><span className="settings-icon">09</span><div><h2>Storefront images & festival promotions</h2><p>Manage the homepage background, service card images and seasonal campaign pop-up.</p></div></div>
<form action={saveVisualSettings} className="admin-settings-form" encType="multipart/form-data">
<h3>Hero background image</h3><label className="admin-setting-field">Upload hero background<input type="file" name="hero_image" accept="image/jpeg,image/png,image/webp"/><small className="note">JPG, PNG or WebP · max 3 MB · recommended 1920 × 900 px (wide landscape). Choose a sharp property/security installation photo with open space behind the text.</small></label><label className="admin-setting-field">Upload hero feature image<input type="file" name="hero_foreground_image" accept="image/jpeg,image/png,image/webp"/><small className="note">JPG, PNG or WebP · max 3 MB · recommended 1200 × 900 px (4:3 landscape). This replaces the camera photograph on the right side of the hero.</small></label>
<div className="admin-settings-divider"/><h3>Homepage service category images</h3><p className="note">Set the photos shown on the three service cards below the hero section. JPG, PNG or WebP · max 3 MB each · recommended 900 × 650 px landscape.</p><label className="admin-setting-field">CCTV installation image<input type="file" name="service_installation_image" accept="image/jpeg,image/png,image/webp"/></label><label className="admin-setting-field">Security assessments image<input type="file" name="service_assessment_image" accept="image/jpeg,image/png,image/webp"/></label><label className="admin-setting-field">Maintenance & support image<input type="file" name="service_support_image" accept="image/jpeg,image/png,image/webp"/></label><div className="admin-settings-divider"/><h3>Festival / seasonal promotion pop-up</h3>
<label className="admin-setting-toggle"><input type="checkbox" name="promo_enabled" defaultChecked={bool(promotion.enabled,false)}/><span>Enable promotional pop-up</span></label>
<Field label="Promotion title" name="promo_title" value={str(promotion.title)} placeholder="Good Friday Security Offer"/>
<label className="admin-setting-field">Promotion message<textarea name="promo_message" rows={3} defaultValue={str(promotion.message)} placeholder="A short seasonal message"/></label>
<label className="admin-setting-field">Promotion image<input type="file" name="promo_image" accept="image/jpeg,image/png,image/webp"/><small className="note">JPG, PNG or WebP · max 3 MB · recommended 1200 × 600 px (2:1). Keep text out of the image.</small></label>
<div className="admin-settings-two"><Field label="Button label" name="promo_cta_label" value={str(promotion.cta_label,"Explore offers")}/><Field label="Button destination" name="promo_cta_url" value={str(promotion.cta_url,"/products")}/></div>
<div className="admin-settings-two"><Field label="Starts at (optional)" name="promo_starts_at" type="datetime-local" value={str(promotion.starts_at)}/><Field label="Ends at (optional)" name="promo_ends_at" type="datetime-local" value={str(promotion.ends_at)}/></div>
<p className="note">Visitors can close the advert. It appears only while enabled and within the optional schedule. The saved preview and remove control are shown below the save button.</p><button className="button" type="submit">Save images & promotions</button>
</form>{(() => { const imagePath=str(promotion.image_path); const imageUrl=imagePath?admin.storage.from("product-media").getPublicUrl(imagePath).data.publicUrl:""; return <div className="admin-promo-preview"><h4>Saved promotion preview</h4>{promotion.title||promotion.message||imageUrl?<div className="admin-promo-preview-card">{imageUrl&&<img src={imageUrl} alt="" /> }<div><strong>{str(promotion.title,"Untitled promotion")}</strong><p>{str(promotion.message,"No promotion message saved.")}</p><span className="note">{bool(promotion.enabled,false)?"Enabled":"Disabled"} · {str(promotion.starts_at,"No start date")} → {str(promotion.ends_at,"No end date")}</span><p><a className="text-link" href={str(promotion.cta_url,"/products")} target="_blank" rel="noreferrer">{str(promotion.cta_label,"Explore offers")} ↗</a></p></div></div>:<p className="note">No promotion has been saved yet. Save one above to see its preview here.</p>}<form action={removePromotion}><button className="button danger" type="submit" disabled={!promotion.title&&!promotion.message&&!promotion.image_path}>Remove saved promotion</button></form><p className="note">Removing disables the pop-up and clears its saved text, dates, link and image.</p></div>; })()}</article>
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
          <p className="note">Online checkout currently processes NGN orders only. This switch hides sign-up links and closes the public registration page. Supabase Auth email-confirmation rules remain configured in Supabase.</p>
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
      <article className="card admin-settings-card admin-payment-settings">
        <div className="admin-settings-card-heading"><span className="settings-icon">06</span><div><h2>Payment gateway management</h2><p>Configure, enable and select the gateways customers can use at checkout.</p></div></div>
        <form action={saveAdminSettings} className="admin-settings-form">
          <input type="hidden" name="settingsKey" value="payments"/>
          <label className="admin-setting-field">Default checkout gateway
            <select name="default_provider" defaultValue={defaultProvider} disabled={!providers.length}>
              {providers.map(provider => <option key={provider} value={provider}>{provider[0].toUpperCase()+provider.slice(1)}</option>)}
            </select>
          </label>
          <button className="button" type="submit" disabled={!providers.length}>Save default gateway</button>
        </form>
        <div className="admin-provider-list">
          {gatewayStatuses.map(status => <div className="admin-provider-row" key={status.provider}><div><strong>{status.provider[0].toUpperCase()+status.provider.slice(1)}</strong><small>{status.error || (status.storage === "database" ? `Saved in Supabase · ${status.mode.toUpperCase()} mode` : status.storage === "environment" ? `Using Vercel environment variables · ${status.mode.toUpperCase()} mode` : "No credentials saved")}</small></div><span className={status.enabled?"status-pill status-active":"status-pill"}>{status.enabled?"Enabled":"Disabled"}</span></div>)}
        </div>
        <div className="admin-provider-list">
          <div className="admin-provider-row"><div><strong>Credential encryption</strong><small>PAYMENT_CREDENTIALS_ENCRYPTION_KEY</small></div><span className={process.env.PAYMENT_CREDENTIALS_ENCRYPTION_KEY ? "status-pill status-active" : "status-pill"}>{process.env.PAYMENT_CREDENTIALS_ENCRYPTION_KEY ? "Configured" : "Missing in hosting environment"}</span></div>
        </div>
        <div className="admin-payment-webhooks">
          <h3>Provider webhook URLs</h3>
          <p className="note">Copy the matching webhook URL into each provider dashboard. Keep the callback URL registered as well.</p>
          {(["paystack","flutterwave","monnify"] as const).map(provider => <div className="admin-provider-row" key={provider}><div><strong>{provider[0].toUpperCase()+provider.slice(1)}</strong><small>Webhook: {process.env.NEXT_PUBLIC_SITE_URL ? process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/,"") : "Set NEXT_PUBLIC_SITE_URL"}/api/webhooks/{provider}</small><small>Callback: {process.env.NEXT_PUBLIC_SITE_URL ? process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/,"") : "Set NEXT_PUBLIC_SITE_URL"}/payments/{provider}/callback</small></div></div>)}
        </div>
        <div className="admin-payment-gateway-forms">
          <h3>Gateway credentials</h3>
          <p className="note">Enter new credentials to replace saved values. Leave secret fields blank to keep the existing credentials. Saved secrets are encrypted on the server and are never sent back to this page.</p>
          {(["paystack","flutterwave","monnify"] as const).map(provider => {
            const status = gatewayStatuses.find(item => item.provider === provider);
            return <div className="admin-gateway-item" key={provider}>
            <form action={savePaymentGateway} className="admin-settings-form admin-gateway-form">
              <input type="hidden" name="provider" value={provider}/>
              <div className="admin-settings-card-heading"><div><h3>{provider[0].toUpperCase()+provider.slice(1)}</h3><p>{provider==="paystack"?"Card and bank payments":provider==="flutterwave"?"Cards, bank and supported local methods":"Bank transfer and supported checkout methods"}</p></div><span className={status?.enabled?"status-pill status-active":"status-pill"}>{status?.enabled?"Enabled":"Not enabled"}</span></div>
              <label className="admin-setting-field">Environment
                <select name="mode" defaultValue={status?.mode || "test"}>
                  <option value="test">Test / Sandbox</option><option value="live">Live</option>
                </select>
              </label>
              {provider==="monnify" ? <>
                <label className="admin-setting-field">Monnify API key<input name="api_key" type="password" autoComplete="new-password" placeholder="Paste API key (blank keeps saved value)"/></label>
                <label className="admin-setting-field">Monnify secret key<input name="secret_key" type="password" autoComplete="new-password" placeholder="Paste secret key (blank keeps saved value)"/></label>
                <label className="admin-setting-field">Monnify contract code<input name="contract_code" type="text" autoComplete="off" placeholder="Enter contract code (blank keeps saved value)"/></label>
              </> : <>
                <label className="admin-setting-field">{provider==="paystack"?"Paystack secret key":"Flutterwave secret key"}<input name="secret_key" type="password" autoComplete="new-password" placeholder="Paste secret key (blank keeps saved value)"/></label>
                <label className="admin-setting-field">{provider==="paystack"?"Webhook signing secret (optional)":"Webhook secret hash"}<input name="webhook_secret" type="password" autoComplete="new-password" placeholder={provider==="paystack"?"Optional; defaults to the Paystack secret key":"Paste webhook secret (blank keeps saved value)"}/></label>
              </>}
              <Toggle label="Enable this gateway for customer checkout" name="enabled" checked={Boolean(status?.enabled)}/>
              <button className="button" type="submit">Save {provider[0].toUpperCase()+provider.slice(1)} settings</button>
            </form>
            <form action={testPaymentGateway} className="admin-gateway-test-form"><input type="hidden" name="provider" value={provider}/><button className="button outline" type="submit">Test connection</button></form>
            </div>;
          })}
        </div>
        <p className="note">Webhook endpoints must also be registered in each provider dashboard. Use test credentials first. For Monnify, the environment selector automatically chooses the official sandbox or live API host.</p>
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
    <p className="admin-settings-footnote">Security note: payment credentials are encrypted in a private table and never sent to the browser. Supabase service-role keys and email API keys remain server-only.</p>
  </div></section>;
}
