import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage() {
  const db = await createClient();
  if (!db) redirect("/login?notice=Configure%20Supabase");

  const { data: { user }, error } = await db.auth.getUser();
  if (error || !user) {
    redirect("/login?notice=Your%20password%20reset%20link%20is%20invalid%20or%20has%20expired.");
  }

  return (
    <div className="auth">
      <AuthForm mode="update" />
    </div>
  );
}
