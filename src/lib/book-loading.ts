/** Ask the open storybook to load every page's pictures now (before printing). */
export const WARM_EVENT = "wanderslate:load-all-pages";

/** Browsers fetch a font only when it's first drawn, so pages not opened yet would print in a stand-in font. */
export async function loadBookFonts(): Promise<void> {
  const fonts = new Set<string>();
  document.querySelectorAll(".book-print-all .book-page :is(p, h2, dt, dd, li, span)").forEach((el) => {
    const s = getComputedStyle(el);
    fonts.add(`${s.fontStyle} ${s.fontWeight} 16px ${s.fontFamily}`);
  });
  await Promise.all([...fonts].map((f) => document.fonts.load(f).catch(() => [])));
}

/** Loads every picture and font in the book, then resolves (or after `ms`, so printing never hangs on a slow photo). */
export async function loadWholeBook(ms = 8000): Promise<void> {
  window.dispatchEvent(new Event(WARM_EVENT));
  const imgs = [...document.querySelectorAll<HTMLImageElement>(".book-print-all img")];
  const loaded = (img: HTMLImageElement) =>
    img.complete
      ? Promise.resolve()
      : new Promise<void>((done) => {
          img.addEventListener("load", () => done(), { once: true });
          img.addEventListener("error", () => done(), { once: true });
        });
  await Promise.race([Promise.all([...imgs.map(loaded), loadBookFonts()]), new Promise((done) => setTimeout(done, ms))]);
}
