"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRememberedAccount } from "@/lib/remembered-account";

/** Top right: "Sign in" for guests (always optional), the first letter of the email once signed in. */
export function AccountButton({ current, className = "" }: { current: boolean; className?: string }) {
  const email = useRememberedAccount();
  useEffect(() => {
    const page = document.documentElement;
    page.classList.toggle("has-account", !!email);
    if (email) page.style.setProperty("--account-letter", JSON.stringify(email[0]!.toUpperCase()));
    else page.style.removeProperty("--account-letter");
  }, [email]);
  return (
    <Link
      href="/account"
      aria-label={email ? "Your account" : undefined}
      aria-current={current ? "page" : undefined}
      className={`min-h-11 min-w-11 items-center justify-center gap-1.5 whitespace-nowrap text-sm font-bold no-underline ${className}`}
    >
      {/* Both are in the page; the has-account class on <html> picks one (globals.css). */}
      <span className="account-letter size-9 place-items-center rounded-full border-2 border-ink bg-tape text-base leading-none" aria-hidden />
      <span className="account-guest items-center gap-1.5">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
          <circle cx="12" cy="8" r="4" />
          <path d="M4.5 20c1-4 4-6 7.5-6s6.5 2 7.5 6" />
        </svg>
        Sign in
      </span>
    </Link>
  );
}
