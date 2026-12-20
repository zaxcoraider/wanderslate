import type { PageContent } from "./book";

// How the storybook is read: one page at a time on a phone, or two side by side (a "spread") on a wide screen.
// Like a real book, the cover stands alone on the right, then pages pair up: 2–3, 4–5… (page numbers from 1).

/** The first page index of the spread that shows page `i`. */
export function spreadStart(i: number, two: boolean): number {
  if (!two || i <= 0) return Math.max(0, i);
  return i % 2 === 1 ? i : i - 1;
}

/** Page indexes on screen for the spread starting at `start`. */
export function spreadPages(start: number, total: number, two: boolean): number[] {
  if (!two || start === 0 || start + 1 >= total) return [start];
  return [start, start + 1];
}

export function nextStart(start: number, total: number, two: boolean): number {
  const to = two ? (start === 0 ? 1 : start + 2) : start + 1;
  return to < total ? to : start;
}

export function prevStart(start: number, two: boolean): number {
  if (!two) return Math.max(0, start - 1);
  return start <= 1 ? 0 : start - 2;
}

/** "Page 3 of 12" or "Pages 2–3 of 12". */
export function pageCount(start: number, total: number, two: boolean): string {
  const shown = spreadPages(start, total, two);
  return shown.length === 2 ? `Pages ${shown[0]! + 1}–${shown[1]! + 1} of ${total}` : `Page ${start + 1} of ${total}`;
}

/** A line for the contents list. */
export function pageLabel(page: PageContent<unknown>): string {
  switch (page.kind) {
    case "cover":
      return "Cover";
    case "dedication":
      return "Dedication";
    case "map":
      return "The route map";
    case "chapter":
      return `Part ${page.act}: ${page.heading}`;
    case "scene":
      return `Scene ${page.scene} · ${page.landmark}`;
    case "end":
      return "The end";
  }
}

/** A saved reading place, if it still fits the book (pages can be hidden after it was saved). */
export function readPlace(saved: string | null, total: number): number {
  const n = Number(saved);
  return Number.isInteger(n) && n > 0 && n < total ? n : 0;
}
