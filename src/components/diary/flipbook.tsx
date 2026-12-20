"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Book } from "@/lib/book";
import { BookPageView } from "./book-pages";
import { diaryFontVars } from "./fonts";
import "./diary.css";

/**
 * The storybook viewer: one page at a time, swipe on a phone, arrow keys on a desktop.
 * Every page is in the page (hidden on screen), so printing gives the whole book as A5 sheets.
 */
export function Flipbook({
  book,
  toolbar,
}: {
  book: Book;
  toolbar?: ReactNode;
}) {
  const [index, setIndex] = useState(0);
  const [drag, setDrag] = useState(0);
  const start = useRef<number | null>(null);
  const total = book.pages.length;
  const locations = book.pages.flatMap((p) =>
    p.kind === "scene" ? [p.landmark] : [],
  );

  const go = useCallback(
    (to: number) => setIndex(Math.max(0, Math.min(total - 1, to))),
    [total],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      )
        return;
      if (e.key === "ArrowRight") go(index + 1);
      if (e.key === "ArrowLeft") go(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index]);

  return (
    <div className={`book-print-all ${diaryFontVars}`}>
      <div className="mx-auto w-full max-w-[min(100%,calc((100dvh-11rem)*148/210))] print:max-w-none">
        <div
          className="relative touch-pan-y select-none"
          onPointerDown={(e) => {
            if (e.pointerType === "mouse") return;
            start.current = e.clientX;
          }}
          onPointerMove={(e) => {
            if (start.current != null) setDrag(e.clientX - start.current);
          }}
          onPointerUp={() => {
            if (start.current == null) return;
            if (drag < -50) go(index + 1);
            if (drag > 50) go(index - 1);
            start.current = null;
            setDrag(0);
          }}
          onPointerCancel={() => {
            start.current = null;
            setDrag(0);
          }}
        >
          {book.pages.map((page, i) => (
            <div
              key={i}
              className={`book-slot book-turn shadow-[0_6px_24px_rgb(29_43_58/0.18)] print:shadow-none ${i === index ? "" : "hidden"}`}
              style={
                i === index && drag
                  ? {
                      transform: `translateX(${drag}px) rotate(${drag / 60}deg)`,
                    }
                  : undefined
              }
              aria-hidden={i !== index}
            >
              <BookPageView
                page={page}
                style={book.style}
                mapSrc={book.mapSrc}
                locations={locations}
                art={book.art}
                sample={!!book.sample}
              />
            </div>
          ))}
        </div>
      </div>

      <nav
        aria-label="Pages"
        className="mt-4 flex items-center justify-between gap-3 print:hidden"
      >
        <button
          type="button"
          className="btn-secondary whitespace-nowrap px-4"
          onClick={() => go(index - 1)}
          disabled={index === 0}
        >
          ← Back
        </button>
        <p className="whitespace-nowrap text-xs sm:text-sm" aria-live="polite">
          Page {index + 1} of {total}
        </p>
        <button
          type="button"
          className="btn-primary whitespace-nowrap px-4"
          onClick={() => go(index + 1)}
          disabled={index === total - 1}
        >
          Next →
        </button>
      </nav>
      {toolbar && <div className="mt-4 print:hidden">{toolbar}</div>}
    </div>
  );
}
