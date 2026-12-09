"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const enquirySchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.email().max(254),
  phone: z.string().trim().max(40),
  service: z.string().trim().min(1).max(100),
  message: z.string().trim().min(10).max(5000),
});

export type ContactFormState = {
  status: "idle" | "success" | "error";
  message: string;
};

export async function submitContactRequest(
  _previousState: ContactFormState,
  formData: FormData,
): Promise<ContactFormState> {
  // Quiet honeypot: bots that fill this hidden field are not stored.
  if (String(formData.get("website") || "").trim()) {
    return { status: "success", message: "Thank you. Your enquiry has been received." };
  }

  const parsed = enquirySchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    phone: formData.get("phone") || "",
    service: formData.get("service"),
    message: formData.get("message"),
  });

  if (!parsed.success) {
    return { status: "error", message: "Please check your details and make sure your message is at least 10 characters." };
  }

  const db = await createClient();
  if (!db) {
    return { status: "error", message: "The enquiry form is not connected yet. Please contact us on WhatsApp or by phone." };
  }

  const { error } = await db.from("contact_requests").insert({
    full_name: parsed.data.fullName,
    email: parsed.data.email,
    phone: parsed.data.phone,
    service: parsed.data.service,
    message: parsed.data.message,
  });

  if (error) {
    return { status: "error", message: "We could not submit your enquiry. Please try again or contact us directly." };
  }

  return { status: "success", message: "Thank you. Your enquiry has been sent. Our team will be in touch." };
}
