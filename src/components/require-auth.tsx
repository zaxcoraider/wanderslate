"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useSession, type SessionUser } from "@/lib/use-session";

/** Shows children only to a signed-in user; sends everyone else to sign in and back. */
export function RequireAuth({ children }: { children: (user: SessionUser) => ReactNode }) {
  const session = useSession();
  const router = useRouter();
  const path = usePathname();

  useEffect(() => {
    if (session.status === "signed-out") router.replace(`/signin?next=${encodeURIComponent(path)}`);
  }, [session.status, router, path]);

  if (session.status !== "signed-in") {
    return <p className="mx-auto w-full max-w-3xl pt-4 text-slate">Checking sign-in…</p>;
  }
  return <>{children(session.user)}</>;
}
