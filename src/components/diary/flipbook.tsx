"use client";

import { flushSync } from "react-dom";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { Book } from "@/lib/book";
import { nextStart, pageCount, pageLabel, prevStart, readPlace, spreadPages, spreadStart } from "@/lib/book-reading";
import { BookPageView } from "./book-pages";
import { ExportPanel } from "./export-panel";
import { PhotoZoom } from "./photo-zoom";
import { loadBookFonts, WARM_EVENT } from "@/lib/book-loading";
import { Ambience } from "./ambience";
import { TrailerPanel } from "./trailer-panel";
import type { NarrationSource } from "./trailer-studio";
import { diaryFontVars } from "./fonts";
import "./diary.css";

// Two pages side by side only where they fit: a wide, landscape screen.
const WIDE = "(min-width: 1024px) and (min-aspect-ratio: 5/4)";
function useWide() {
  return useSyncExternalStore(
    (onChange) => {
      const m = window.matchMedia(WIDE);
      m.addEventListener("change", onChange);
      return () => m.removeEventListener("change", onChange);
    },
    () => window.matchMedia(WIDE).matches,
    () => false,
  );
}

function useFullscreen() {
  return useSyncExternalStore(
    (onChange) => {
      document.addEventListener("fullscreenchange", onChange);
      return () => document.removeEventListener("fullscreenchange", onChange);
    },
    () => !!document.fullscreenElement,
    () => false,
  );
}

/** The round arrows beside the book on a wide screen. */
const SIDE = "relative size-14 rounded-full px-0 text-xl";

const noSubscribe = () => () => {};
const canFullscreen = () => typeof document !== "undefined" && !!document.fullscreenEnabled;

/**
 * The storybook viewer: one page at a time on a phone (swipe), two side by side on a wide screen (arrow keys),
 * a contents list, full screen, and it reopens where you stopped reading (when given a placeKey).
 * Every page is in the page (hidden on screen), so printing gives the whole book as A5 sheets.
 */
export function Flipbook({
  book,
  toolbar,
  placeKey,
  downloads,
  painting,
  trailer,
  narration,
}: {
  book: Book;
  toolbar?: ReactNode;
  placeKey?: string;
  /** Show the download panel (PDF, pictures, Instagram). */
  downloads?: boolean;
  /** Set while pictures are still being painted, so nobody saves a half-finished book by accident. */
  painting?: string | null;
  /** The trailer: "save" lets the reader save it as a video, "play" only plays it (shared links). */
  trailer?: "save" | "play";
  /** Where the trailer's narrator comes from (owner's trip or the demo); none on shared links. */
  narration?: NarrationSource;
}) {
  const total = book.pages.length;
  const two = useWide();
  const full = useFullscreen();
  // null = not turned yet this visit: open at the saved place (0 = the cover).
  const [chosen, setChosen] = useState<number | null>(null);
  const [turn, setTurn] = useState<"next" | "prev" | null>(null);
  const [drag, setDrag] = useState(0);
  const start = useRef<number | null>(null);
  const reader = useRef<HTMLDivElement>(null);
  const contents = useRef<HTMLDetailsElement>(null);
  const [zoom, setZoom] = useState<{ src: string; alt: string } | null>(null);
  const touch = useRef(false);
  const locations = book.pages.flatMap((p) => (p.kind === "scene" ? [p.landmark] : []));

  const storeKey = placeKey ? `wanderslate:read:${placeKey}` : null;
  // Where the reader stopped last time, kept on this phone (the server can't see it, so it starts at the cover).
  const saved = useSyncExternalStore(
    noSubscribe,
    () => (storeKey ? readPlace(localStorage.getItem(storeKey), total) : 0),
    () => 0,
  );
  const index = chosen ?? saved;
  const resumed = chosen === null && saved > 0;
  const at = spreadStart(Math.min(index, total - 1), two);
  const shown = spreadPages(at, total, two);

  function go(to: number, how?: "next" | "prev") {
    const next = Math.max(0, Math.min(total - 1, to));
    setTurn(how ?? null);
    setChosen(next);
    if (storeKey) localStorage.setItem(storeKey, String(next));
  }
  // Progressive loading: pages near the one being read load their pictures first; the rest follow a few seconds
  // later (not on data-saver or slow connections) or right before printing, so the whole book is always there.
  const [warm, setWarm] = useState(false);
  useEffect(() => {
    const warmUp = () => flushSync(() => setWarm(true));
    window.addEventListener("beforeprint", warmUp);
    window.addEventListener(WARM_EVENT, warmUp);
    const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    const slow = !!net?.saveData || /2g|3g/.test(net?.effectiveType ?? "");
    const timer = slow ? 0 : window.setTimeout(() => setWarm(true), 3000);
    return () => {
      window.removeEventListener("beforeprint", warmUp);
      window.removeEventListener(WARM_EVENT, warmUp);
      clearTimeout(timer);
    };
  }, []);
  useEffect(() => {
    if (warm) void loadBookFonts();
  }, [warm, book]);
  // Safari can't tell the page its paper size: the Americas print on Letter, everyone else on A4 (diary.css, print).
  useEffect(() => {
    document.documentElement.classList.toggle("paper-letter", /^(America|US|Canada|Pacific\/Honolulu)/.test(Intl.DateTimeFormat().resolvedOptions().timeZone ?? ""));
  }, []);
  // A PDF saved from the print window is named after the page title: use the book's own.
  useEffect(() => {
    let was: string | null = null;
    const before = () => {
      was ??= document.title;
      document.title = book.title;
    };
    const after = () => {
      if (was !== null) document.title = was;
      was = null;
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, [book.title]);
  // The page you're looking at gets the whole connection first; its neighbours load once everything on screen has.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const done = () => setSettled(true);
    const t = document.readyState === "complete" ? setTimeout(done, 300) : undefined;
    window.addEventListener("load", done, { once: true });
    return () => {
      clearTimeout(t);
      window.removeEventListener("load", done);
    };
  }, []);
  const near = (i: number) => warm || shown.includes(i) || (settled && i >= shown[0]! - 2 && i <= shown.at(-1)! + 3);
  const forward = () => go(nextStart(at, total, two), "next");
  const back = () => go(prevStart(at, two), "prev");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") forward();
      if (e.key === "ArrowLeft" || e.key === "PageUp") back();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const jump = (i: number) => {
    go(i, i > at ? "next" : "prev");
    if (contents.current) contents.current.open = false;
  };

  // Page size: as big as the screen allows, A5 shaped; two of them side by side on a spread.
  const room = full ? "100dvh - 7rem" : two ? "100dvh - 12rem" : "100dvh - 11rem";
  const width = two ? `min(100%, calc((${room}) * 296 / 210))` : `min(100%, calc((${room}) * 148 / 210))`;

  return (
    <div ref={reader} className={`book-print-all book-reader ${full ? "book-full" : ""} ${diaryFontVars}`}>
      {resumed && (
        <p className="mb-3 flex flex-wrap items-center justify-center gap-x-3 text-sm print:hidden" role="status">
          Opened where you stopped reading.
          <button type="button" className="underline underline-offset-4" onClick={() => go(0, "prev")}>
            Start from the cover
          </button>
        </p>
      )}
      {/* Wide screens: Back and Next stand beside the book, in reach without scrolling. The row is a grid there and plain blocks on phones. */}
      <div className={two ? `grid grid-cols-[3.5rem_minmax(0,1fr)_3.5rem] items-center gap-x-4 print:block ${full ? "" : "xl:-mx-18 print:mx-0"}` : ""}>
      <div className={`book-stage mx-auto w-full ${two ? "col-start-2 row-start-1" : ""}`} style={{ maxWidth: width }}>
        <div
          className={`book-spread relative touch-pan-y select-none ${two ? "grid grid-cols-2" : ""}`}
          onClick={(e) => {
            const el = e.target as HTMLElement;
            // A photo opens full screen to zoom in.
            const img = el.closest(".bk-photo img, .bk-extra img, .bk-polaroid img, .bk-cover-bleed img") as HTMLImageElement | null;
            if (img?.currentSrc) return setZoom({ src: img.currentSrc, alt: img.alt || "Photo" });
            // On a phone, a tap near the left or right edge turns the page (like a book app).
            if (!touch.current || two || el.closest("a, button, input, textarea, select")) return;
            const box = e.currentTarget.getBoundingClientRect();
            const at = (e.clientX - box.left) / box.width;
            if (at > 0.7) forward();
            else if (at < 0.3) back();
          }}
          onPointerDown={(e) => {
            touch.current = e.pointerType !== "mouse";
            if (e.pointerType === "mouse") return;
            start.current = e.clientX;
          }}
          onPointerMove={(e) => {
            if (start.current != null) setDrag(e.clientX - start.current);
          }}
          onPointerUp={() => {
            if (start.current == null) return;
            if (drag < -50) forward();
            if (drag > 50) back();
            start.current = null;
            setDrag(0);
          }}
          onPointerCancel={() => {
            start.current = null;
            setDrag(0);
          }}
        >
          {book.pages.map((page, i) => {
            const on = shown.includes(i);
            // On a wide screen a page on its own (the cover, an odd last page) sits in the middle.
            const side = two ? (shown.length === 1 ? "col-span-2 mx-auto w-1/2" : i === shown[0] ? "book-left" : "book-right") : "";
            return (
              <div
                key={`${i}-${on ? at : "off"}`}
                className={`book-slot relative shadow-[0_6px_24px_rgb(29_43_58/0.18)] print:shadow-none ${on ? `book-turn ${turn ? `book-turn-${turn}` : ""} ${side}` : "hidden"}`}
                style={on && drag && !two ? { transform: `translateX(${drag}px) rotate(${drag / 60}deg)` } : undefined}
                aria-hidden={!on}
              >
                <BookPageView page={page} style={book.style} mapSrc={book.mapSrc} locations={locations} art={book.art} sample={!!book.sample} design={book.design} lazy={!near(i)} />
                {on && two && shown.length === 2 && <div aria-hidden className={`book-gutter ${i === shown[0] ? "book-gutter-left" : "book-gutter-right"} print:hidden`} />}
              </div>
            );
          })}
        </div>
      </div>

      {/* On phones the row floats above the bottom bar until you reach its own place, so Next is always in view. */}
      <nav
        aria-label="Pages"
        className={two ? "contents print:hidden" : "mt-4 flex items-center justify-between gap-3 max-sm:sticky max-sm:bottom-[calc(var(--bottom-nav,0px)+0.5rem)] max-sm:z-10 max-sm:-mx-2 max-sm:rounded-lg max-sm:bg-paper/95 max-sm:p-2 max-sm:shadow-[0_4px_16px_rgb(0_0_0/0.2)] print:hidden"}
      >
        <button type="button" className={two ? `btn-secondary col-start-1 row-start-1 ${SIDE}` : "btn-secondary whitespace-nowrap px-4"} onClick={back} disabled={at === 0}>
          ← <span className={two ? "sr-only" : ""}>Back</span>
        </button>
        <p className={`whitespace-nowrap text-xs sm:text-sm ${two ? "col-start-2 row-start-2 mt-3 text-center" : ""}`} aria-live="polite">
          {pageCount(at, total, two)}
        </p>
        <button type="button" className={two ? `btn-primary col-start-3 row-start-1 ${SIDE}` : "btn-primary whitespace-nowrap px-4"} onClick={forward} disabled={shown.at(-1) === total - 1}>
          <span className={two ? "sr-only" : ""}>Next</span> →
        </button>
      </nav>
      </div>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-x-3 print:hidden">
        <details
          ref={contents}
          className="min-w-28 flex-1"
          // It opens under the book: bring the list into view (in full screen it would sit off the bottom).
          onToggle={(e) => e.currentTarget.open && e.currentTarget.querySelector("ol")?.scrollIntoView({ behavior: "smooth", block: "nearest" })}
        >
          <summary className="cursor-pointer whitespace-nowrap py-3 text-sm font-bold underline-offset-4 hover:underline">Contents</summary>
          <ol className="mt-2 max-h-72 space-y-1 overflow-y-auto rounded border border-board bg-sheet p-2 text-sm" aria-label="Contents">
            {book.pages.map((page, i) => (
              <li key={i}>
                <button
                  type="button"
                  className={`w-full min-h-11 rounded px-2 py-1.5 text-left hover:bg-paper ${shown.includes(i) ? "bg-paper font-bold" : ""} ${page.kind === "chapter" ? "mt-1 uppercase tracking-wide" : page.kind === "scene" ? "pl-5" : ""}`}
                  aria-current={shown.includes(i) ? "page" : undefined}
                  onClick={() => jump(i)}
                >
                  <span className="mr-2 text-xs text-slate">{i + 1}</span>
                  {pageLabel(page)}
                </button>
              </li>
            ))}
          </ol>
        </details>
        <div className="flex items-center gap-4">
          <Ambience style={book.style} />
          <FullscreenButton reader={reader} full={full} />
        </div>
      </div>
      {toolbar && !full && <div className="mt-4 print:hidden">{toolbar}</div>}
      {/* Side by side on a wide screen; the one you open takes the whole row. */}
      {!full && (downloads || trailer) && (
        <div className="items-start gap-x-4 lg:grid lg:grid-cols-2 lg:[&>details:only-child]:col-span-2 lg:[&>details[open]]:col-span-2">
          {trailer && <TrailerPanel book={book} canSave={trailer === "save"} narration={narration} />}
          {downloads && <ExportPanel book={book} current={shown[0]} painting={painting} />}
        </div>
      )}
      {zoom && <PhotoZoom src={zoom.src} alt={zoom.alt} onClose={() => setZoom(null)} />}
    </div>
  );
}

function FullscreenButton({ reader, full }: { reader: React.RefObject<HTMLDivElement | null>; full: boolean }) {
  const can = useSyncExternalStore(
    noSubscribe,
    canFullscreen,
    () => false,
  );
  if (!can) return null; // iPhones can't put a page element in full screen.
  return (
    <button
      type="button"
      className="min-h-11 text-sm font-bold underline underline-offset-4"
      onClick={() => (full ? document.exitFullscreen() : reader.current?.requestFullscreen())?.catch(() => {})}
    >
      {full ? "Exit full screen" : "⛶ Full screen"}
    </button>
  );
}
