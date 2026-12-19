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

const OFFLINE = "We can't reach Wanderslate. Check your connection and try again.";

/** An error whose message is already written for people. Anything else (a dropped connection) becomes OFFLINE. */
class GuestError extends Error {}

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
      if (error.status === 0) throw new GuestError(OFFLINE);
      // A server hiccup or rate limit is temporary: keep the only copy of the guest's details and ask to retry.
      // Anything else (the guest was removed or its details no longer work) can't recover: start a fresh guest below.
      if (error.status === 429 || (error.status ?? 0) >= 500)
        throw new GuestError("We couldn't reopen your saved trips. Try again in a minute in this browser.");
    }

    const res = await fetch("/api/guest", { method: "POST" });
    const body = (await res.json().catch(() => null)) as ({ ok: true } & Pass) | { ok: false; message: string } | null;
    if (!res.ok || !body?.ok) throw new GuestError(body && !body.ok ? body.message : "We can't start a new trip right now. Try again in a minute.");
    localStorage.setItem(KEY, JSON.stringify({ email: body.email, password: body.password }));
    const { error } = await auth.signIn.email({ email: body.email, password: body.password });
    if (error) throw new GuestError("We can't start a new trip right now. Try again in a minute.");
    announceAuthChange();
  })()
    .catch((e: unknown) => {
      throw e instanceof GuestError ? e : new Error(OFFLINE);
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}
