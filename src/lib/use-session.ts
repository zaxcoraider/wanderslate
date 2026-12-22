"use client";

import { useEffect, useState } from "react";
import { backend, onAuthChange } from "./backend";
import { offlineIndex, reachable } from "./offline-trip";

// The last signed-in user on this phone, so trips saved for offline still open with no signal.
const LAST_USER = "wanderslate:last-user";

export type SessionUser = { id: string; email: string; name?: string | null };
export type SessionState =
  | { status: "checking" }
  | { status: "unreachable" }
  | { status: "signed-out" }
  | { status: "signed-in"; user: SessionUser };

// The last answer, kept while the site stays open. Moving between pages shows it at once and checks again quietly,
// instead of flashing a loading screen every time. Always null for the first page, so it matches the server's HTML.
let lastAnswer: SessionState | null = null;
/** After signing out or deleting everything: the next page must ask again. */
export const forgetSessionAnswer = () => {
  lastAnswer = null;
};

/** Reads the signed-in user in browser code. Renders "checking" on the first page, never blocks the page. */
export function useSession(): SessionState {
  const [state, setState] = useState<SessionState>(() => lastAnswer ?? { status: "checking" });

  useEffect(() => {
    let alive = true;
    const read = async () => {
      // No signal (or the backend can't be reached). With a trip saved for offline, carry on as the last user
      // on this phone; otherwise say so instead of "checking" forever. Never signs anyone out while offline.
      const offline = () => {
        if (!alive) return;
        const last = offlineIndex().length ? readLastUser() : null;
        setState(last ? { status: "signed-in", user: last } : { status: "unreachable" });
      };
      let user;
      try {
        const { data } = await backend().auth.getSession();
        user = data?.session?.user;
      } catch {
        return offline();
      }
      if (!alive) return;
      // Offline, the session check can answer "nobody" instead of failing, even while the device claims to be
      // online. With a trip saved for offline, check that the site really answers before treating it as signed out.
      if (!user && offlineIndex().length && readLastUser() && (!navigator.onLine || !(await reachable()))) return offline();
      if (!alive) return;
      // Remember the user for offline use. Never forget them on an unconfirmed "nobody": that may just be no signal.
      try {
        if (user) localStorage.setItem(LAST_USER, JSON.stringify({ id: user.id, email: user.email ?? "", name: user.name }));
      } catch {}
      const answer: SessionState = user ? { status: "signed-in", user: { id: user.id, email: user.email ?? "", name: user.name } } : { status: "signed-out" };
      lastAnswer = user ? answer : null;
      setState(answer);
    };
    void read();
    const off = onAuthChange(() => void read());
    return () => {
      alive = false;
      off();
    };
  }, []);

  return state;
}

function readLastUser(): SessionUser | null {
  try {
    const u = JSON.parse(localStorage.getItem(LAST_USER) ?? "null");
    return u && typeof u.id === "string" ? { id: u.id, email: String(u.email ?? ""), name: u.name ?? null } : null;
  } catch {
    return null;
  }
}
