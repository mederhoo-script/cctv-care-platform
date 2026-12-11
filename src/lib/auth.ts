import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function requireUser(returnTo = "/account") {
  const db = await createClient();
  if (!db) redirect("/login?notice=Configure%20Supabase");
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
