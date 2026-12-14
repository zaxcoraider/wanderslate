import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Scene not found" };

// 404: a "missing scene" slate, in the same production-paperwork style as the rest of the app.
export default function NotFound() {
  return (
    <div className="mx-auto max-w-md space-y-6 pt-14 text-center">
      <div className="overflow-hidden rounded border border-board bg-white text-left shadow-[0_18px_30px_-18px_rgba(29,43,58,0.45)]">
        <div className="flex items-stretch bg-ink text-paper">
          <div className="slate-stripes w-6 shrink-0" aria-hidden />
          <dl className="grid flex-1 grid-cols-[auto_auto_1fr] gap-x-4 px-3 py-2 text-xs">
            <dt className="text-paper/70">Scene</dt>
            <dt className="text-paper/70">Take</dt>
            <dt className="text-paper/70">Location</dt>
            <dd className="title text-lg">404</dd>
            <dd className="title text-lg">0</dd>
            <dd className="title truncate text-lg">Unknown</dd>
          </dl>
        </div>
        <div className="space-y-2 p-4">
          <h1 className="title text-2xl">This scene isn&apos;t in the script.</h1>
          <p className="text-sm">The link may be old or mistyped, or the storybook may no longer be shared.</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-4">
        <Link href="/" className="btn-primary">
          Back to the start
        </Link>
        <Link href="/demo" className="underline underline-offset-4">
          Flip through the demo
        </Link>
      </div>
    </div>
  );
}
