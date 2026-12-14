"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogoMark } from "@/components/logo";
import { announceAuthChange, backend } from "@/lib/backend";
import { useSession } from "@/lib/use-session";

export function SiteHeader() {
  const session = useSession();
  const router = useRouter();

  async function signOut() {
    await backend().auth.signOut();
    announceAuthChange();
    router.push("/");
  }

  return (
    <header className="mx-auto flex w-full max-w-3xl print:hidden items-center justify-between gap-4 px-5 py-4">
      <Link href="/" className="title flex shrink-0 items-center gap-2 text-lg tracking-wide no-underline sm:text-xl" aria-label="Wanderslate home">
        <LogoMark className="size-7 sm:size-8" />
        Wanderslate
      </Link>
      <nav className="flex items-center gap-3 text-xs sm:gap-4 sm:text-sm">
        {session.status === "checking" && <span className="text-slate">…</span>}
        {session.status === "signed-out" && (
          <Link href="/signin" className="underline underline-offset-4">
            Sign in
          </Link>
        )}
        {session.status === "signed-in" && (
          <>
            <Link href="/trips" className="underline underline-offset-4">
              My trips
            </Link>
            <button type="button" onClick={signOut} className="min-h-11 underline underline-offset-4">
              Sign out
            </button>
          </>
        )}
      </nav>
    </header>
  );
}
