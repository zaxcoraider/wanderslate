"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { announceAuthChange, backend, friendlyError } from "@/lib/backend";

export function AuthForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [mode, setMode] = useState<"signin" | "signup">(params.get("mode") === "signup" ? "signup" : "signin");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "").trim();
    setBusy(true);
    setError(null);
    try {
      const auth = backend().auth;
      if (mode === "signup") {
        const up = await auth.signUp.email({ email, password, name: name || email.split("@")[0] });
        if (up.error) return setError(friendlyError(up.error));
      }
      const res = await auth.signIn.email({ email, password });
      if (res.error) return setError(friendlyError(res.error));
      announceAuthChange();
      router.push(next);
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const isUp = mode === "signup";
  return (
    <form onSubmit={submit} className="space-y-5" noValidate={false}>
      <h1 className="title text-2xl">{isUp ? "Create your account" : "Sign in"}</h1>
      {isUp && (
        <label className="block space-y-1">
          <span className="font-bold">Your name</span>
          <input name="name" autoComplete="name" maxLength={80} className="field" />
        </label>
      )}
      <label className="block space-y-1">
        <span className="font-bold">Email</span>
        <input name="email" type="email" required autoComplete="email" className="field" />
      </label>
      <label className="block space-y-1">
        <span className="font-bold">Password</span>
        <input
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete={isUp ? "new-password" : "current-password"}
          className="field"
        />
        {isUp && <span className="text-xs text-slate">At least 8 characters.</span>}
      </label>
      {error && (
        <p role="alert" className="border-l-4 border-take pl-3 text-sm text-take">
          {error}
        </p>
      )}
      <button type="submit" className="btn-primary w-full" disabled={busy}>
        {busy ? "One moment…" : isUp ? "Create account" : "Sign in"}
      </button>
      <p className="text-sm">
        {isUp ? "Already have an account? " : "New here? "}
        <button
          type="button"
          className="min-h-11 underline underline-offset-4"
          onClick={() => {
            setMode(isUp ? "signin" : "signup");
            setError(null);
          }}
        >
          {isUp ? "Sign in" : "Create an account"}
        </button>
      </p>
    </form>
  );
}

/** Only allow redirects to our own paths, never to another site. */
function safeNext(value: string | null): string {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/diaries";
}
