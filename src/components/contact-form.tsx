"use client";

import { useActionState } from "react";
import { submitContactRequest, type ContactFormState } from "@/app/contact/actions";

const initialState: ContactFormState = { status: "idle", message: "" };

export function ContactForm({ productName }: { productName?: string }) {
  const [state, action, pending] = useActionState(submitContactRequest, initialState);

  return (
    <form className="formbox" action={action}>
      <span className="eyebrow">Send an enquiry</span>
      <h2>How can we help?</h2>
      {state.message && (
        <p className="note" role="status" aria-live="polite">{state.message}</p>
      )}
      <div className="field">
        <label htmlFor="contact-name">Full name</label>
        <input id="contact-name" name="fullName" autoComplete="name" minLength={2} maxLength={120} required />
      </div>
      <div className="field">
        <label htmlFor="contact-email">Email address</label>
        <input id="contact-email" name="email" type="email" autoComplete="email" maxLength={254} required />
      </div>
      <div className="field">
        <label htmlFor="contact-phone">Phone number <span className="note">(optional)</span></label>
        <input id="contact-phone" name="phone" type="tel" autoComplete="tel" maxLength={40} />
      </div>
      <div className="field">
        <label htmlFor="contact-service">What do you need?</label>
        <select id="contact-service" name="service" defaultValue="General enquiry" required>
          <option>General enquiry</option>
          <option>Product enquiry</option>
          <option>CCTV installation</option>
          <option>Security assessment</option>
          <option>Maintenance and support</option>
          <option>Reseller or distribution</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor="contact-message">Message</label>
        <textarea id="contact-message" name="message" minLength={10} maxLength={5000} rows={5} defaultValue={productName ? `I am interested in ${productName}. Please share more details.` : ""} required />
      </div>
      <div className="honeypot" aria-hidden="true">
        <label htmlFor="contact-website">Leave this field empty</label>
        <input id="contact-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <button className="button" type="submit" disabled={pending}>
        {pending ? "Sending enquiry…" : "Send enquiry"}
      </button>
    </form>
  );
}
