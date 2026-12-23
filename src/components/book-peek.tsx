"use client";

import Link from "next/link";
import { useState } from "react";
import { BookPageView } from "@/components/diary/book-pages";
import { diaryFontVars } from "@/components/diary/fonts";
import "@/components/diary/diary.css";
import type { Book } from "@/lib/book";

/**
 * The home hero's book: the demo storybook's cover, tilted, with a few real pages to flip through
 * (cover → map → a scene → the end), with a link to the full demo.
 */
export function BookPeek({ book }: { book: Book }) {
  const pick = [
    book.pages.findIndex((p) => p.kind === "cover"),
    book.pages.findIndex((p) => p.kind === "map"),
    book.pages.findIndex((p) => p.kind === "scene"),
    book.pages.findIndex((p) => p.kind === "end"),
  ].filter((i) => i >= 0);
  const [at, setAt] = useState(0);
  const page = book.pages[pick[at]!]!;
  const locations = book.pages.flatMap((p) =>
    p.kind === "scene" ? [p.landmark] : [],
  );
  const names = ["Cover", "The route", "A scene", "The end"];

  return (
    <div className={`mx-auto w-full max-w-[22rem] ${diaryFontVars}`}>
      {/* Not a link itself: some pages (the route map) carry their own links. */}
      <div className="-rotate-2 shadow-[0_22px_40px_-20px_rgba(29,43,58,0.55)]">
        <div key={at} className="peek-page book-slot">
          <BookPageView
            page={page}
            style={book.style}
            mapSrc={book.mapSrc}
            locations={locations}
            art={book.art}
            sample
          />
        </div>
      </div>
      <div
        className="mt-5 flex items-center justify-center gap-3"
        role="group"
        aria-label="Flip through the sample storybook"
      >
        <button
          type="button"
          className="btn-secondary size-11 px-0"
          aria-label="Previous page"
          disabled={at === 0}
          onClick={() => setAt((n) => n - 1)}
        >
          ←
        </button>
        <p
          className="min-w-28 text-center text-xs text-slate"
          aria-live="polite"
        >
          {names[at]} · {at + 1} of {pick.length}
        </p>
        <button
          type="button"
          className="btn-secondary size-11 px-0"
          aria-label="Next page"
          disabled={at === pick.length - 1}
          onClick={() => setAt((n) => n + 1)}
        >
          →
        </button>
      </div>
      <p className="mt-2 text-center text-sm">
        <Link href="/demo" className="underline underline-offset-4">
          Open the whole storybook
        </Link>
      </p>
    </div>
  );
}
