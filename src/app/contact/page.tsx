import { ContactForm } from "@/components/contact-form";
import { getPublicBusinessSettings } from "@/lib/site-settings";
import {whatsapp} from "@/lib/site";

export const metadata = { title: "Contact CCTV Care" };

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string }>;
}) {
  const [params,business] = await Promise.all([searchParams,getPublicBusinessSettings()]);
  const productName = params.product?.slice(0, 160);

  return (
    <>
      <section className="pagehero image-pagehero pagehero-contact">
        <div className="container">
          <span className="eyebrow">Let&apos;s talk security</span>
          <h1>Contact {business.name}</h1>
          <p>Tell us what you want to protect, the equipment you are considering or the support you need.</p>
        </div>
      </section>
      <section className="section">
        <div className="container contact-layout">
          <div className="contact-details">
            <article className="card"><h3>Call us</h3><p>Speak with the CCTV Care team.</p><a href={"tel:" + business.phone}>{business.phone}</a></article>
            <article className="card"><h3>WhatsApp</h3><p>Send an enquiry about your requirements.</p><a href={whatsapp("Hello "+business.name+", I would like to make an enquiry.",business.whatsapp)}>Start a conversation</a></article>
            <article className="card"><h3>Business location</h3><p>{business.address||"Contact us to confirm our business address."}</p>{business.support_hours&&<span className="note">{business.support_hours}</span>}</article>
            {business.email&&<article className="card"><h3>Email</h3><a href={"mailto:"+business.email}>{business.email}</a></article>}
          </div>
          <ContactForm productName={productName} />
        </div>
      </section>
    </>
  );
}
