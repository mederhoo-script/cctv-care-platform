import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const requestedNext = url.searchParams.get("next");
  // Only allow destinations used by the application; never accept an arbitrary redirect URL.
  const next = requestedNext === "/reset-password" || requestedNext === "/account"
    ? requestedNext
    : "/account";

  if (code) {
    const db = await createClient();
    if (db) {
      const { error } = await db.auth.exchangeCodeForSession(code);
      if (!error) return NextResponse.redirect(new URL(next, url.origin));
    }
  }

  return NextResponse.redirect(
    new URL("/login?notice=The%20link%20may%20have%20expired.%20Request%20a%20new%20one.", url.origin),
  );
}
