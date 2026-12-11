import { whatsapp } from "@/lib/site";
export const metadata = { title: "CCTV Installation Services" };

const services = [
  {
    title: "Home CCTV installation",
    description: "Plan camera positions and coverage for residential properties.",
    image: "https://images.unsplash.com/photo-1558008258-3256797b43f3?auto=format&fit=crop&w=1200&q=85",
  },
  {
    title: "Office & commercial systems",
    description: "Surveillance planning for offices, shops and commercial spaces.",
    image: "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1200&q=85",
  },
  {
    title: "Industrial & warehouse coverage",
    description: "Discuss wider-area monitoring and operational visibility.",
    image: "https://images.unsplash.com/photo-1581092921461-eab62e97a780?auto=format&fit=crop&w=1200&q=85",
  },
  {
    title: "Camera upgrades & extensions",
    description: "Extend or improve an existing CCTV installation.",
    image: "https://images.unsplash.com/photo-1557597774-9d273605dfa9?auto=format&fit=crop&w=1200&q=85",
  },
];

export default function Page() {
  return (
    <>
      <section className="pagehero image-pagehero pagehero-installation installation-hero">
        <div className="container">
          <span className="eyebrow">Professional services</span>
          <h1>Professional CCTV installation</h1>
          <p>System planning and installation support for homes, workplaces and commercial environments.</p>
        </div>
      </section>
      <section className="section installation-section">
        <div className="container">
          <div className="installation-service-grid">
            {services.map((service) => (
              <article
                className="installation-service-card"
                key={service.title}
                style={{ backgroundImage: `linear-gradient(90deg, rgba(5,16,34,.88), rgba(5,16,34,.28)), url("${service.image}")` }}
              >
                <div>
                  <h2>{service.title}</h2>
                  <p>{service.description}</p>
                </div>
              </article>
            ))}
          </div>
          <div className="cta installation-cta">
            <div>
              <h2>Plan an installation assessment</h2>
              <p>Share your location and project requirements.</p>
            </div>
            <a className="button" href={whatsapp("I need a CCTV installation assessment.")}>Request assessment</a>
          </div>
        </div>
      </section>
      <style>{`
        .installation-hero { padding-block: clamp(22px, 4vw, 42px); }
        .installation-hero .container { padding-block: 0; }
        .installation-hero h1 { margin: 6px 0 5px; }
        .installation-hero p { margin: 0; }
        .installation-section { padding-block: clamp(16px, 2.5vw, 28px); }
        .installation-service-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
        .installation-service-card { min-height: 205px; display: flex; align-items: end; padding: clamp(16px, 2.5vw, 26px); border-radius: 14px; overflow: hidden; background-position: center; background-size: cover; color: white; box-shadow: inset 0 0 0 1px rgba(255,255,255,.12); }
        .installation-service-card h2 { color: white; font-size: clamp(17px, 2vw, 23px); margin: 0 0 6px; }
        .installation-service-card p { color: rgba(255,255,255,.9); margin: 0; max-width: 440px; font-size: 14px; line-height: 1.5; }
        .installation-cta { margin-top: 16px !important; }
        @media (max-width: 640px) {
          .installation-service-grid { grid-template-columns: 1fr; gap: 9px; }
          .installation-service-card { min-height: 165px; border-radius: 11px; }
        }
      `}</style>
    </>
  );
}
