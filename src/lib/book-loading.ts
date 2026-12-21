/** Ask the open storybook to load every page's pictures now (before printing). */
export const WARM_EVENT = "wanderslate:load-all-pages";

/** Loads every picture in the book, then resolves (or after `ms`, so printing never hangs on a slow photo). */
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
  await Promise.race([Promise.all(imgs.map(loaded)), new Promise((done) => setTimeout(done, ms))]);
}
