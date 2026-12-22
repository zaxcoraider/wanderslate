"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { EmailSignIn } from "@/components/email-sign-in";
import { GoogleSignIn } from "@/components/google-sign-in";
import { CardSkeleton } from "@/components/skeleton";
import { claimGuestTrips } from "@/lib/account";
import { isGuestEmail } from "@/lib/account-rules";
import { ensureGuest } from "@/lib/guest";
import { savedGuestPass } from "@/lib/guest-pass";
import { forgetAccount, rememberAccount, rememberedAccount } from "@/lib/remembered-account";
import { useSession, type SessionUser } from "@/lib/use-session";

/**
 * Shows children with this browser's user. No sign-up needed: a visitor gets a guest pass on the spot. Someone whose
 * email sign-in ran out is asked to sign in again instead, so they never land on an empty guest shelf.
 */
export function RequireAuth({ children }: { children: (user: SessionUser) => ReactNode }) {
  const session = useSession();
  const [problem, setProblem] = useState<string | null>(null);
  const [expired, setExpired] = useState<string | null>(null);
  // Signed in with an email while this browser still holds a guest whose trips haven't moved (the last try failed).
  const [moving, setMoving] = useState(true);
  const email = session.status === "signed-in" ? session.user.email : null;

  useEffect(() => {
    if (session.status !== "signed-out") return;
    const account = rememberedAccount();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads what this browser remembers, after the session check
    if (account) return setExpired(account);
    ensureGuest().catch((e: unknown) => setProblem(e instanceof Error ? e.message : "Something went wrong. Try again."));
  }, [session.status]);

  useEffect(() => {
    if (email === null) return;
    let alive = true;
    void (async () => {
      if (email && !isGuestEmail(email) && !rememberedAccount()) rememberAccount(email);
      if (!isGuestEmail(email) && savedGuestPass()) await claimGuestTrips();
      if (alive) setMoving(false);
    })();
    return () => {
      alive = false;
    };
  }, [email]);

  const message = problem ?? (session.status === "unreachable" ? "We can't reach Wanderslate. Check your connection and try again." : null);
  if (message) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 pt-4">
        <p role="alert" className="alert">
          {message}
        </p>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => window.location.reload()} className="btn-secondary">
            Try again
          </button>
          {/* No new guest right now (a busy shared connection): an account still opens. */}
          {session.status === "signed-out" && (
            <Link href="/account" className="btn-primary">
              Sign in instead
            </Link>
          )}
        </div>
      </div>
    );
  }
  if (session.status === "signed-out" && expired) {
    return (
      <div className="mx-auto w-full max-w-xl space-y-5 pt-4">
        <h1 className="title text-3xl">Welcome back</h1>
        <p>You&apos;ve been signed out. Sign in to open your trips.</p>
        <GoogleSignIn />
        <EmailSignIn email={expired} />
        <button
          type="button"
          className="min-h-11 text-sm underline underline-offset-4"
          onClick={() => {
            forgetAccount();
            setExpired(null);
            ensureGuest().catch((e: unknown) => setProblem(e instanceof Error ? e.message : "Something went wrong. Try again."));
          }}
        >
          Carry on as a guest instead
        </button>
      </div>
    );
  }
  // Only someone with guest trips still to move has anything to wait for.
  if (session.status !== "signed-in" || (moving && !isGuestEmail(session.user.email) && savedGuestPass())) return <CardSkeleton label="Getting your trips ready…" />;
  return <>{children(session.user)}</>;
}
