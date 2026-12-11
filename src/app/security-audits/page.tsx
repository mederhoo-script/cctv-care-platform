import { whatsapp } from "@/lib/site";

export const metadata = { title: "CCTV Security Audits" };

export default function Page() {
  return (
    <>
      <section className="audit-hero">
        <div className="container audit-hero-inner">
          <span className="eyebrow">Review your coverage</span>
          <h1>Don&apos;t Guess About Your Security. Audit It.</h1>
          <p>A structured review can help identify coverage gaps, equipment concerns and opportunities to improve your surveillance setup.</p>
        </div>
      </section>
      <section className="section audit-content">
        <div className="container split">
          <div className="content">
            <h2>Understand how your system performs</h2>
            <p>Discuss your current setup and identify next steps for your property or business.</p>
            <ul>
              <li>Camera coverage and visibility review</li>
              <li>Potential blind spots and access areas</li>
              <li>Recorder, storage and system condition discussion</li>
              <li>Practical recommendations based on your needs</li>
            </ul>
          </div>
          <div className="feature">
            <h2>Start with a security assessment conversation.</h2>
            <p>Tell us about the site, existing equipment and concerns you want to address.</p>
            <a className="button" href={whatsapp("I would like a CCTV security audit.")}>Request assessment</a>
          </div>
        </div>
      </section>
      <style>{`
        .audit-hero {
          position: relative;
          isolation: isolate;
          overflow: hidden;
          padding: clamp(42px, 6vw, 76px) 0;
          color: #fff;
          background: #101d35 url("https://images.unsplash.com/photo-1557597774-9d273605dfa9?auto=format&fit=crop&w=2000&q=85") center 48% / cover no-repeat;
        }
        .audit-hero::before {
          content: "";
          position: absolute;
          inset: 0;
          z-index: -1;
          background: linear-gradient(90deg, rgba(5, 15, 32, .9), rgba(5, 15, 32, .66) 58%, rgba(5, 15, 32, .38));
        }
        .audit-hero-inner { max-width: 1180px; }
        .audit-hero h1 {
          max-width: 760px;
          margin: 10px 0 12px;
          color: #fff;
          font-size: clamp(2rem, 4.5vw, 3.6rem);
          line-height: 1.08;
        }
        .audit-hero p {
          max-width: 680px;
          margin: 0;
          color: rgba(255,255,255,.9);
          font-size: clamp(.98rem, 1.5vw, 1.12rem);
        }
        .audit-hero .eyebrow { color: #d8e8ff; }
        .audit-content { padding-top: clamp(28px, 4vw, 48px); }
        @media (max-width: 640px) {
          .audit-hero { padding: 34px 0 38px; background-position: 58% center; }
          .audit-hero h1 { margin-top: 8px; }
          .audit-content { padding-top: 24px; }
        }
      `}</style>
    </>
  );
}
