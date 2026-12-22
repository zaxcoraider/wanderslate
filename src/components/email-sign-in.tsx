"use client";

import { useEffect, useRef, useState } from "react";
import { sendCode, signInWithCode } from "@/lib/account";

/** Email, then a 6-digit code. No password. Used to add an email to guest trips and to sign in again. */
export function EmailSignIn({ email: known = "", onDone }: { email?: string; onDone?: (result: { moved: number; warning?: string }) => void }) {
  const [email, setEmail] = useState(known);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const codeField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (sentTo) codeField.current?.focus();
  }, [sentTo]);
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function send() {
    setBusy(true);
    setError(null);
    const res = await sendCode(email);
    setBusy(false);
    if (!res.ok) return setError(res.message);
    setCode("");
    setSentTo(res.email);
    setWait(60);
  }
  async function verify() {
    setBusy(true);
    setError(null);
    const res = await signInWithCode(sentTo!, code);
    setBusy(false);
    if (!res.ok) return setError(res.message);
    onDone?.(res);
  }

  return (
    <form
      noValidate
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) void (sentTo ? verify() : send());
      }}
    >
      {sentTo ? (
        <>
          <p role="status">
            We sent a 6-digit code to <b className="break-all">{sentTo}</b>. If you don&apos;t see it, check your spam folder.
          </p>
          <label className="block space-y-1">
            <span className="block font-bold">Code</span>
            <input
              ref={codeField}
              className="field max-w-48 text-xl tracking-[0.3em]"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={12}
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </label>
        </>
      ) : (
        <label className="block space-y-1">
          <span className="block font-bold">Email</span>
          <input className="field max-w-md" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
      )}
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy} className="btn-primary">
          {sentTo ? (busy ? "Signing in…" : "Sign in") : busy ? "Sending…" : "Email me a code"}
        </button>
        {sentTo && (
          <>
            <button type="button" disabled={busy || wait > 0} onClick={() => void send()} className="btn-secondary">
              {wait > 0 ? `Send again in ${wait} s` : "Send a new code"}
            </button>
            <button type="button" disabled={busy} onClick={() => (setSentTo(null), setError(null))} className="min-h-11 text-sm underline underline-offset-4">
              Use a different email
            </button>
          </>
        )}
      </div>
    </form>
  );
}
