"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { GlobeLogo } from "@/components/globe-logo";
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
    <header className="relative mx-auto flex w-full max-w-5xl justify-center px-5 pt-4 pb-2 print:hidden">
      <Link
        href="/"
        aria-label="Wanderslate home"
        className="flex flex-col items-center gap-1 pt-10 no-underline"
      >
        <span className="block size-36 sm:size-44">
          <GlobeLogo />
        </span>
        <span className="title text-2xl tracking-wide sm:text-3xl">Wanderslate</span>
      </Link>
      <nav className="absolute right-5 top-4 flex items-center gap-3 text-xs sm:gap-4 sm:text-sm">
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
