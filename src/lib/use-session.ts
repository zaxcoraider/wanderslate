"use client";

import { useEffect, useState } from "react";
import { backend, onAuthChange } from "./backend";

export type SessionUser = { id: string; email: string; name?: string | null };
export type SessionState = { status: "checking" } | { status: "signed-out" } | { status: "signed-in"; user: SessionUser };

/** Reads the signed-in user in browser code. Renders "checking" first, never blocks the page. */
export function useSession(): SessionState {
  const [state, setState] = useState<SessionState>({ status: "checking" });

  useEffect(() => {
    let alive = true;
    const read = async () => {
      const { data } = await backend().auth.getSession();
      const user = data?.session?.user;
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
