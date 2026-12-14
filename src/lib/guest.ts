"use client";

import { announceAuthChange, backend } from "./backend";

// Guest pass: no sign-up. The first time a visitor needs their own space (starting a trip, My trips),
// the server makes a hidden guest account; the browser keeps its sign-in details and signs in quietly.
// Trips belong to this browser. Clearing site data loses them (share links keep working).

const KEY = "wanderslate:guest";
type Pass = { email: string; password: string };

const saved = (): Pass | null => {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? "null") as Pass | null;
    return p?.email && p?.password ? p : null;
  } catch {
    return null;
  }
};

let inFlight: Promise<void> | null = null;

/** Makes sure this browser is signed in as its guest. Throws an Error with a sentence for people. */
export function ensureGuest(): Promise<void> {
  inFlight ??= (async () => {
    const auth = backend().auth;
    const { data } = await auth.getSession();
    if (data?.session?.user) return;

    const old = saved();
    if (old) {
      const { error } = await auth.signIn.email(old);
      if (!error) return announceAuthChange();
      if (error.status === 0) throw new Error("We can't reach Wanderslate. Check your connection and try again.");
      // The guest is gone (or its details were changed): start a fresh one below.
    }

    const res = await fetch("/api/guest", { method: "POST" });
    const body = (await res.json().catch(() => null)) as ({ ok: true } & Pass) | { ok: false; message: string } | null;
    if (!res.ok || !body?.ok) throw new Error(body && !body.ok ? body.message : "We can't start a new trip right now. Try again in a minute.");
    localStorage.setItem(KEY, JSON.stringify({ email: body.email, password: body.password }));
    const { error } = await auth.signIn.email({ email: body.email, password: body.password });
    if (error) throw new Error("We can't start a new trip right now. Try again in a minute.");
    announceAuthChange();
  })().finally(() => {
    inFlight = null;
  });
  return inFlight;
}
