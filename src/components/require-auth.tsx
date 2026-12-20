"use client";

import { useEffect, useState, type ReactNode } from "react";
import { CardSkeleton } from "@/components/skeleton";
import { ensureGuest } from "@/lib/guest";
import { useSession, type SessionUser } from "@/lib/use-session";

/** Shows children with this browser's user. There is no sign-up: a visitor gets a guest pass on the spot. */
export function RequireAuth({
  children,
}: {
  children: (user: SessionUser) => ReactNode;
}) {
  const session = useSession();
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (session.status !== "signed-out") return;
    ensureGuest().catch((e: unknown) =>
      setProblem(
        e instanceof Error ? e.message : "Something went wrong. Try again.",
      ),
    );
  }, [session.status]);

  const message =
    problem ??
    (session.status === "unreachable"
      ? "We can't reach Wanderslate. Check your connection and try again."
      : null);
  if (message) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 pt-4">
        <p role="alert" className="text-take">
          {message}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="btn-secondary"
        >
          Try again
        </button>
      </div>
    );
  }
  if (session.status !== "signed-in") {
    return <CardSkeleton label="Getting your trips ready…" />;
  }
  return <>{children(session.user)}</>;
}
