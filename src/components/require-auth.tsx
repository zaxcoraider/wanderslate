"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ensureGuest } from "@/lib/guest";
import { useSession, type SessionUser } from "@/lib/use-session";

/** Shows children with this browser's user. There is no sign-up: a visitor gets a guest pass on the spot. */
export function RequireAuth({ children }: { children: (user: SessionUser) => ReactNode }) {
  const session = useSession();
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (session.status !== "signed-out") return;
    ensureGuest().catch((e: unknown) => setProblem(e instanceof Error ? e.message : "Something went wrong. Try again."));
  }, [session.status]);

  if (problem) {
    return (
      <p role="alert" className="mx-auto w-full max-w-3xl pt-4 text-take">
        {problem}
      </p>
    );
  }
  if (session.status !== "signed-in") {
    return <p className="mx-auto w-full max-w-3xl pt-4 text-slate">Getting your trips ready…</p>;
  }
  return <>{children(session.user)}</>;
}
