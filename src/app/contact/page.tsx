import { ContactForm } from "@/components/contact-form";
import { site, whatsapp } from "@/lib/site";

export const metadata = { title: "Contact CCTV Care" };

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string }>;
}) {
  const params = await searchParams;
  const productName = params.product?.slice(0, 160);

  return (
    <>
      <section className="pagehero">
        <div className="container">
          <span className="eyebrow">Let&apos;s talk security</span>
          <h1>Contact CCTV Care</h1>
          <p>Tell us what you want to protect, the equipment you are considering or the support you need.</p>
        </div>
      </section>
      <section className="section">
        <div className="container contact-layout">
          <div className="contact-details">
            <article className="card">
              <h3>Call us</h3>
              <p>Speak with the CCTV Care team.</p>
              <a href={"tel:" + site.phone}>{site.phone}</a>
            </article>
            <article className="card">
              <h3>WhatsApp</h3>
              <p>Send an enquiry about your requirements.</p>
              <a href={whatsapp()}>Start a conversation</a>
            </article>
            <article className="card">
              <h3>Business location</h3>
              <p>Office address and operating hours will be published after confirmation.</p>
              <span className="note">Address to be confirmed</span>
            </article>
          </div>
          <ContactForm productName={productName} />
        </div>
      </section>
    </>
  );
}
