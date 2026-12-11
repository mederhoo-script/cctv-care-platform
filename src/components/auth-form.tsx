"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Mode = "login" | "register" | "reset" | "update";

export function AuthForm({ mode, notice }: { mode: Mode; notice?: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(notice || "");
  const router = useRouter();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");

    try {
      const db = createClient();

      if (mode === "register") {
        const { data, error } = await db.auth.signUp({
          email,
          password,
          options: { data: { full_name: name } },
        });
        if (error) throw error;
        if (data.session) {
          router.push("/account");
          router.refresh();
        } else {
          setMessage("Account created, but Supabase is still requiring email confirmation. Turn off Confirm email in Supabase Authentication settings to allow immediate sign-in.");
        }
      } else if (mode === "login") {
        const { error } = await db.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.push("/account");
        router.refresh();
      } else if (mode === "reset") {
        const { error } = await db.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin + "/auth/callback?next=/reset-password",
        });
        if (error) throw error;
        setMessage("If an account exists for that email, a password reset link has been sent.");
      } else {
        const { error } = await db.auth.updateUser({ password });
        if (error) throw error;
        await db.auth.signOut();
        router.push("/login?notice=Your%20password%20has%20been%20updated.%20Please%20sign%20in.");
        router.refresh();
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const title =
    mode === "login" ? "Welcome back" :
    mode === "register" ? "Create your account" :
    mode === "update" ? "Choose a new password" : "Reset your password";

  return (
    <form className="formbox" onSubmit={submit}>
      <span className="eyebrow">CCTV Care account</span>
      <h1>{title}</h1>
      {message && <p className="note" role="status">{message}</p>}

      {mode === "register" && (
        <div className="field">
          <label htmlFor="full-name">Full name</label>
          <input id="full-name" value={name} onChange={(event) => setName(event.target.value)} required />
        </div>
      )}

      {mode !== "update" && (
        <div className="field">
          <label htmlFor="email">Email address</label>
          <input id="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </div>
      )}

      {mode !== "reset" && (
        <div className="field">
          <label htmlFor="password">{mode === "update" ? "New password" : "Password"}</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={8}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            required
          />
        </div>
      )}

      <button className="button" disabled={busy}>
        {busy ? "Please wait…" :
          mode === "login" ? "Sign in" :
          mode === "register" ? "Create account" :
          mode === "update" ? "Update password" : "Send reset link"}
      </button>

      <p className="note">
        {mode === "login" ? (
          <>New here? <Link className="auth-switch-link" href="/register">Create an account</Link> · <Link className="auth-switch-link" href="/forgot-password">Forgot password?</Link></>
        ) : mode === "update" ? (
          <Link className="auth-switch-link" href="/login">Back to sign in</Link>
        ) : (
          <Link className="auth-switch-link" href="/login">Back to sign in</Link>
        )}
      </p>
      {mode !== "update" && <p className="note">Trade accounts remain at retail access until reviewed and approved.</p>}
    </form>
  );
}
