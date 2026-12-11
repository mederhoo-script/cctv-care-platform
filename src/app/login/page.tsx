import { AuthForm } from "@/components/auth-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; next?: string }>;
}) {
  const params = await searchParams;
  return <div className="auth"><AuthForm mode="login" notice={params.notice} next={params.next} /></div>;
}
