import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function requireUser(returnTo = "/account") {
  const db = await createClient();
  if (!db) redirect("/login?notice=Account%20services%20are%20temporarily%20unavailable.%20Please%20try%20again%20later.");
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  return { db, user };
}

export async function requireAdmin() {
  const { db, user } = await requireUser();
  const { data: profile } = await db.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "admin") redirect("/account");
  return { db, user };
}
