"use client";

import Link from "next/link";
import { useState } from "react";
import { Flipbook } from "@/components/diary/flipbook";
import { useFilm } from "@/lib/use-film";
import { PAGE_DESIGNS, type Book, type PageDesign } from "@/lib/book";

/** The demo storybook with the page designs to try (owners pick theirs in the book editor). */
export function DemoBook({ book }: { book: Book }) {
  const [design, setDesign] = useState<PageDesign>("classic");
  useFilm(book.style);
  return (
    <>
      <div className="space-y-4 lg:flex lg:items-end lg:justify-between lg:gap-6 lg:space-y-0 print:hidden">
      <div className="shrink-0">
        <p className="text-xs text-slate">Mystery · Kyoto · sample storybook</p>
        <h1 className="title text-2xl">{book.title}</h1>
      </div>
      <div role="radiogroup" aria-label="Page design" className="-mx-5 flex items-center gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:px-0 lg:gap-1.5 lg:pb-0 print:hidden">
        <span className="hidden shrink-0 text-xs text-slate sm:inline">Page design:</span>
        {PAGE_DESIGNS.map((d) => (
          <button
            key={d.id}
            type="button"
            role="radio"
            aria-checked={design === d.id}
            title={d.hint}
            onClick={() => setDesign(d.id)}
            className={`min-h-11 shrink-0 rounded-full border-2 px-3 text-sm lg:px-2.5 font-bold ${design === d.id ? "border-ink bg-tape" : "border-board/60 bg-sheet"}`}
          >
            {d.name}
          </button>
        ))}
      </div>
      </div>
      <Flipbook
        placeKey="demo"
        book={{ ...book, design }}
        downloads
        trailer="save"
        narration={{ kind: "demo" }}
      />
      <p className="pt-2 text-center print:hidden">
        <Link href="/trips/new" className="btn-primary w-full sm:w-auto sm:px-10">
          Start your own trip
        </Link>
      </p>
    </>
  );
}
