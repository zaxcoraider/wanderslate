"use client";

import { useEffect, useState } from "react";
import { backend, onAuthChange } from "./backend";
import { offlineIndex } from "./offline-trip";

// The last signed-in user on this phone, so trips saved for offline still open with no signal.
const LAST_USER = "wanderslate:last-user";

export type SessionUser = { id: string; email: string; name?: string | null };
export type SessionState =
  | { status: "checking" }
  | { status: "unreachable" }
  | { status: "signed-out" }
  | { status: "signed-in"; user: SessionUser };

/** Reads the signed-in user in browser code. Renders "checking" first, never blocks the page. */
export function useSession(): SessionState {
  const [state, setState] = useState<SessionState>({ status: "checking" });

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
      // Offline, the session check can answer "nobody" instead of failing: don't treat that as signed out.
      if (!user && !navigator.onLine) return offline();
      try {
        if (user) localStorage.setItem(LAST_USER, JSON.stringify({ id: user.id, email: user.email ?? "", name: user.name }));
        else localStorage.removeItem(LAST_USER);
      } catch {}
      setState(user ? { status: "signed-in", user: { id: user.id, email: user.email ?? "", name: user.name } } : { status: "signed-out" });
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
