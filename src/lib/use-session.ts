"use client";

import { useEffect, useState } from "react";
import { backend, onAuthChange } from "./backend";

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
      let user;
      try {
        const { data } = await backend().auth.getSession();
        user = data?.session?.user;
      } catch {
        // No signal or the backend can't be reached: say so instead of "checking" forever.
        if (alive) setState({ status: "unreachable" });
        return;
      }
      if (!alive) return;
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
