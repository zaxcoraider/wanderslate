"use client";

import Link from "next/link";
import { useEffect } from "react";

// Crash screen: a "cut" slate in the same production-paperwork style as the 404.
// Shown when a page throws while rendering. "Try again" re-renders the page.
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto max-w-md space-y-6 pt-6 text-center">
      <div className="overflow-hidden rounded border border-board bg-white text-left shadow-[0_18px_30px_-18px_rgba(29,43,58,0.45)]">
        <div className="flex items-stretch bg-ink text-paper">
          <div className="slate-stripes w-6 shrink-0" aria-hidden />
          <dl className="grid flex-1 grid-cols-[auto_auto_1fr] gap-x-4 px-3 py-2 text-xs">
            <dt className="text-paper/70">Scene</dt>
            <dt className="text-paper/70">Take</dt>
            <dt className="text-paper/70">Status</dt>
            <dd className="title text-lg">?</dd>
            <dd className="title text-lg">1</dd>
            <dd className="title truncate text-lg text-tape">Cut</dd>
          </dl>
        </div>
        <div className="space-y-2 p-4">
          <h1 className="title text-2xl">Cut! Something went wrong on set.</h1>
          <p className="text-sm">
            This page hit a problem. Your trip and photos are saved. Try the take again, or check your connection if you&apos;re out on a walk.
          </p>
          {error.digest && <p className="text-xs text-slate">Ref: {error.digest}</p>}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-4">
        <button type="button" onClick={reset} className="btn-primary">
          Try again
        </button>
        <Link href="/trips" className="underline underline-offset-4">
          Go to my trips
        </Link>
      </div>
    </div>
  );
}
