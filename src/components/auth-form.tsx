"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Mode = "login" | "register" | "reset" | "update";

function safeNext(value?: string) {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/account";
}

export function AuthForm({ mode, notice, next = "/account" }: { mode: Mode; notice?: string; next?: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(notice || "");
  const router = useRouter();
  const destination = safeNext(next);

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
          options: {
            data: { full_name: name },
            emailRedirectTo: window.location.origin + "/auth/callback?next=" + encodeURIComponent(destination),
          },
        });
        if (error) throw error;
        if (data.session) {
          router.replace(destination);
          router.refresh();
        } else {
          setMessage("Your account has been created. Please confirm your email using the link we sent you to continue.");
        }
      } else if (mode === "login") {
        const { error } = await db.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.replace(destination);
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
        router.replace("/login?notice=Your%20password%20has%20been%20updated.%20Please%20sign%20in.");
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

  const loginHref = "/login" + (destination !== "/account" ? "?next=" + encodeURIComponent(destination) : "");
  const registerHref = "/register" + (destination !== "/account" ? "?next=" + encodeURIComponent(destination) : "");

  return (
    <form className="formbox" onSubmit={submit}>
      <span className="eyebrow">CCTV Care account</span>
      <h1>{title}</h1>
      {mode === "login" && <p className="auth-intro">Sign in to continue securely. Your cart will be waiting for you.</p>}
      {message && <p className="note" role="status">{message}</p>}

      {mode === "register" && (
        <div className="field">
          <label htmlFor="full-name">Full name</label>
          <input id="full-name" value={name} onChange={(event) => setName(event.target.value)} required autoComplete="name" />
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

      <div className="auth-switches">
        {mode === "login" ? (
          <>
            <span>New to CCTV Care?</span>
            <Link className="auth-switch-link" href={registerHref}>Create an account</Link>
            <Link className="auth-text-link" href="/forgot-password">Forgot password?</Link>
          </>
        ) : mode === "update" ? (
          <Link className="auth-switch-link" href="/login">Back to sign in</Link>
        ) : (
          <Link className="auth-switch-link" href={loginHref}>Back to sign in</Link>
        )}
      </div>
      {mode !== "update" && <p className="note">Trade account access is enabled only after CCTV Care reviews and approves your application.</p>}
    </form>
  );
}
