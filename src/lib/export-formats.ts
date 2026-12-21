// What each storybook download is: its size, where the page sits in the frame, and its file names.
// Pure numbers, so they can be tested without a browser.

/** A book page is A5 shaped. */
export const PAGE_RATIO = 148 / 210;

/** Pixel width of one page picture: A5 at 300 dpi for pages and PDFs, A4 at 300 dpi for the cover poster. */
export const PAGE_PX = 1748;
export const POSTER_PX = 2480;

export type ExportKind = "pdf" | "print" | "page" | "pages" | "story" | "square" | "poster";

export const EXPORTS: { kind: ExportKind; name: string; hint: string }[] = [
  { kind: "pdf", name: "Book PDF", hint: "Every page on A5, sharp enough to print" },
  { kind: "print", name: "Home printer PDF", hint: "A4 paper with white margins" },
  { kind: "page", name: "This page", hint: "One picture of the page you're on" },
  { kind: "pages", name: "All pages", hint: "Every page as a picture" },
  { kind: "story", name: "Instagram Story", hint: "Tall 9:16 frames, one per page" },
  { kind: "square", name: "Square posts", hint: "1:1 carousel, up to 20 pages" },
  { kind: "poster", name: "Cover poster", hint: "Your cover, A4 at 300 dpi" },
];

/** Instagram allows 20 pictures in one carousel post. */
export const CAROUSEL_MAX = 20;

export type Frame = { width: number; height: number; page: { x: number; y: number; w: number; h: number } };

/**
 * Story: 1080×1920. Instagram puts its own buttons over the top and bottom ~250 px,
 * so the page stays inside the middle and the brand line sits just under it.
 */
export function storyFrame(): Frame {
  const width = 1080;
  const height = 1920;
  const h = 1340;
  const w = Math.round(h * PAGE_RATIO);
  return { width, height, page: { x: Math.round((width - w) / 2), y: Math.round((height - h) / 2) - 30, w, h } };
}

/** Square post: 1080×1080 with the page standing in the middle. */
export function squareFrame(): Frame {
  const size = 1080;
  const h = 990;
  const w = Math.round(h * PAGE_RATIO);
  return { width: size, height: size, page: { x: Math.round((size - w) / 2), y: Math.round((size - h) / 2), w, h } };
}

/** "Kyoto: The Missing Lantern" → "kyoto-the-missing-lantern" (always something, never empty). */
export function slug(title: string): string {
  const s = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50)
    .replace(/-+$/, "");
  return s || "storybook";
}

/** The file (or zip) name for a download, and each picture's name inside it. */
export function fileName(title: string, kind: ExportKind, page?: number): string {
  const base = slug(title);
  const n = page === undefined ? "" : `-${String(page + 1).padStart(2, "0")}`;
  switch (kind) {
    case "pdf":
      return `${base}.pdf`;
    case "print":
      return `${base}-a4-print.pdf`;
    case "page":
    case "pages":
      return page === undefined ? `${base}-pages.zip` : `${base}-page${n}.jpg`;
    case "story":
      return page === undefined ? `${base}-stories.zip` : `${base}-story${n}.jpg`;
    case "square":
      return page === undefined ? `${base}-square.zip` : `${base}-square${n}.jpg`;
    case "poster":
      return `${base}-poster.jpg`;
  }
}

/** Which pages go into a download. Carousels stop at Instagram's limit. */
export function pagesFor(kind: ExportKind, total: number, current: number): number[] {
  const all = Array.from({ length: total }, (_, i) => i);
  if (kind === "page") return [Math.max(0, Math.min(total - 1, current))];
  if (kind === "poster") return [0];
  if (kind === "square") return all.slice(0, CAROUSEL_MAX);
  return all;
}

/** "1.4 MB", "820 KB". */
export function sizeLabel(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
