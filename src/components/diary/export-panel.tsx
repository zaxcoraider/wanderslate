"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { domToCanvas } from "modern-screenshot";
import type { Book, BookPage } from "@/lib/book";
import { loadWholeBook } from "@/lib/book-loading";
import { buildPdf, type PdfImage } from "@/lib/export-pdf";
import { buildZip } from "@/lib/export-zip";
import { EXPORTS, PAGE_PX, POSTER_PX, fileName, pagesFor, sizeLabel, squareFrame, storyFrame, type ExportKind, type Frame } from "@/lib/export-formats";
import { BookPageView } from "./book-pages";
import { diaryFontVars } from "./fonts";

// Downloads made in the browser: pages are drawn to pictures here, then packed as a PDF, a zip,
// or handed to the phone's share sheet. Nothing is sent to the server, so it costs nothing to run.



/** A finished file, remembered with the book version and design it was made from. */
type Result = { files: File[]; share: boolean; label: string; pages?: BookPage[]; design?: string };

// Page pictures already made, per book version (a reload with new edits or art gives a new pages array).
type Picture = { blob: Blob; width: number; height: number };
const made = new WeakMap<BookPage[], Map<string, Picture>>();

export function ExportPanel({ book, current, painting }: { book: Book; current: number; painting?: string | null }) {
  // Pages are laid out at their final pixel width: Safari puts shadows in the wrong place when a picture is scaled up.
  const [stage, setStage] = useState<{ pages: number[]; px: number } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [last, setResult] = useState<Result | null>(null);
  // The choice tapped last stays marked, so it is clear which file the Download button gives.
  const [picked, setPicked] = useState<ExportKind | null>(null);
  // A new design or new edits make the last file out of date.
  const result = last && last.pages === book.pages && last.design === book.design ? last : null;
  const stageRef = useRef<HTMLDivElement>(null);
  const staged = useRef<(() => void) | null>(null);
  const cancelled = useRef(false);
  const locations = book.pages.flatMap((p) => (p.kind === "scene" ? [p.landmark] : []));
  const total = book.pages.length;

  useEffect(() => {
    if (stage && staged.current) {
      staged.current();
      staged.current = null;
    }
  }, [stage]);

  const mount = (pages: number[], px: number) =>
    new Promise<void>((resolve) => {
      staged.current = resolve;
      setStage({ pages, px });
    });

  async function pagePicture(i: number, px: number): Promise<Picture> {
    let cache = made.get(book.pages);
    if (!cache) made.set(book.pages, (cache = new Map()));
    const key = `${book.design ?? "classic"}|${i}|${px}`;
    const hit = cache.get(key);
    if (hit) return hit;
    const node = stageRef.current?.querySelector<HTMLElement>(`[data-export-page="${i}"] .book-page`);
    if (!node) throw new Error("page not on stage");
    await Promise.all([...node.querySelectorAll("img")].map((img) => img.decode().catch(() => {})));
    keepLines(node);
    const canvas = await domToCanvas(node, {
      scale: px / node.offsetWidth,
      timeout: 20000,
      fetchFn: corsFetch,
    });
    const pic = { blob: await toJpeg(canvas, 0.9), width: canvas.width, height: canvas.height };
    canvas.width = canvas.height = 0; // let phones free the memory now
    cache.set(key, pic);
    return pic;
  }

  async function make(kind: ExportKind) {
    const pages = pagesFor(kind, total, current);
    const px = kind === "poster" ? POSTER_PX : PAGE_PX;
    cancelled.current = false;
    setError(null);
    setResult(null);
    setPicked(kind);
    setBusy("Getting the pages ready…");
    try {
      await mount(pages, px);
      await document.fonts.ready;
      const pictures: ({ i: number } & Picture)[] = [];
      for (const [n, i] of pages.entries()) {
        if (cancelled.current) return;
        setBusy(pages.length > 1 ? `Drawing page ${n + 1} of ${pages.length}…` : "Drawing the page…");
        const pic = await pagePicture(i, px);
        const frame = kind === "story" ? storyFrame() : kind === "square" ? squareFrame() : null;
        pictures.push({ i, ...(frame ? { blob: await inFrame(pic.blob, frame, kind === "story"), width: frame.width, height: frame.height } : pic) });
      }
      if (cancelled.current) return;
      setBusy("Packing it up…");
      setResult({ ...(await pack(kind, pictures)), pages: book.pages, design: book.design });
    } catch (e) {
      console.error("export failed", e);
      setError("We couldn't make that file. Check your connection and try again. If it keeps failing, try Print below.");
    } finally {
      setStage(null);
      setBusy(null);
    }
  }

  async function pack(kind: ExportKind, pictures: ({ i: number } & Picture)[]): Promise<Result> {
    const title = book.title;
    if (kind === "pdf" || kind === "print") {
      const images: PdfImage[] = [];
      for (const p of pictures) images.push({ jpeg: new Uint8Array(await p.blob.arrayBuffer()), width: p.width, height: p.height });
      const pdf = new File([buildPdf(images, kind === "pdf" ? "a5" : "a4", title) as BlobPart], fileName(title, kind), { type: "application/pdf" });
      return { files: [pdf], share: false, label: `${pdf.name} · ${pictures.length} pages · ${sizeLabel(pdf.size)}` };
    }
    const files = pictures.map((p) => new File([p.blob], fileName(title, kind, kind === "poster" ? undefined : p.i), { type: "image/jpeg" }));
    // Phones: the share sheet saves straight to Photos (or Instagram). Computers: one file, or one zip.
    if (canShareFiles(files)) return { files, share: true, label: files.length > 1 ? `${files.length} pictures ready` : "Picture ready" };
    if (files.length === 1) return { files, share: false, label: `${files[0].name} · ${sizeLabel(files[0].size)}` };
    const zip = buildZip(await Promise.all(files.map(async (f) => ({ name: f.name, data: new Uint8Array(await f.arrayBuffer()) }))));
    const file = new File([zip as BlobPart], fileName(title, kind), { type: "application/zip" });
    return { files: [file], share: false, label: `${file.name} · ${files.length} pictures · ${sizeLabel(file.size)}` };
  }

  async function save(r: Result) {
    if (r.share) {
      try {
        await navigator.share({ files: r.files, title: book.title });
      } catch (e) {
        if ((e as Error).name !== "AbortError") setError("Your phone wouldn't open the share sheet. Try again.");
      }
      return;
    }
    const url = URL.createObjectURL(r.files[0]);
    const a = document.createElement("a");
    a.href = url;
    a.download = r.files[0].name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  return (
    <details className="mt-4 rounded border-2 border-board/60 bg-sheet print:hidden">
      <summary className="cursor-pointer px-4 py-3 font-bold">⬇ Download: PDF, pictures, Instagram</summary>
      <div className="space-y-3 border-t border-board/40 px-4 pb-4 pt-3">
        {painting && <p className="notice text-sm">{painting} Wait until it is done, or your file will miss some of them.</p>}
        <div className="grid gap-2 sm:grid-cols-2">
          {EXPORTS.map((x) => {
            const on = picked === x.kind;
            return (
            <button
              key={x.kind}
              type="button"
              aria-pressed={on}
              className={`rounded border-2 px-3 py-2 text-left ${on ? "border-ink bg-tape/30" : "border-board/60 hover:border-ink disabled:opacity-50"}`}
              onClick={() => make(x.kind)}
              disabled={!!busy}
            >
              <span className="block font-bold">
                {on && <span aria-hidden>✓ </span>}
                {x.kind === "page" ? `This page (${current + 1})` : x.name}
              </span>
              <span className="block text-xs text-slate">{x.hint}</span>
            </button>
            );
          })}
        </div>
        <div aria-live="polite" className="min-h-6 text-sm">
          {busy && (
            <p className="flex flex-wrap items-center gap-3 text-slate">
              {busy}
              <button type="button" className="underline underline-offset-4" onClick={() => (cancelled.current = true)}>
                Stop
              </button>
            </p>
          )}
          {!busy && error && <p className="notice">{error}</p>}
          {!busy && result && (
            <div className="flex flex-col gap-2 rounded bg-paper p-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="break-all text-sm">{result.label}</p>
              <button type="button" className="btn-primary shrink-0" onClick={() => save(result)}>
                {result.share ? "Save or share" : "Download"}
              </button>
            </div>
          )}
        </div>
        <p className="text-xs text-slate">
          Made on your device; nothing is uploaded. Prefer paper?{" "}
          <button type="button" className="underline underline-offset-4" onClick={() => void loadWholeBook().then(() => window.print())}>
            Print from your browser
          </button>{" "}
          (one page per sheet).
        </p>
      </div>
      {stage &&
        createPortal(
          <div
            ref={stageRef}
            aria-hidden
            inert
            className={`export-stage ${diaryFontVars}`}
            style={{ position: "fixed", left: -10000, top: 0, width: stage.px, pointerEvents: "none", "--stage-u": `${stage.px / 100}px` } as CSSProperties}
          >
            {stage.pages.map((i) => (
              <div key={i} data-export-page={i} className="book-slot" style={{ width: stage.px }}>
                <BookPageView page={book.pages[i]} style={book.style} mapSrc={book.mapSrc} locations={locations} art={book.art} sample={!!book.sample} design={book.design} />
              </div>
            ))}
          </div>,
          document.body,
        )}
    </details>
  );
}

function canShareFiles(files: File[]) {
  if (typeof navigator.canShare !== "function" || !window.matchMedia("(pointer: coarse)").matches) return false;
  try {
    return navigator.canShare({ files });
  } catch {
    return false;
  }
}

/**
 * Photos and art come from S3 on another domain. The browser may hold a copy fetched without CORS
 * (from the <img> on screen), which can't be read; ask again, bypassing that copy.
 */
async function corsFetch(url: string): Promise<string | false> {
  if (url.startsWith("data:") || url.startsWith(location.origin) || url.startsWith("/")) return false;
  try {
    const res = await fetch(url, { mode: "cors", cache: "no-store" });
    if (!res.ok) return false;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(typeof r.result === "string" ? r.result : false);
      r.onerror = () => resolve(false);
      r.readAsDataURL(blob);
    });
  } catch {
    return false;
  }
}

/** Words on one line stay on one line: a zoomed Safari rounds widths down in the picture, and the last word fell out of its label. */
function keepLines(page: HTMLElement) {
  for (const el of page.querySelectorAll<HTMLElement>("*")) {
    if (![...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim())) continue;
    const range = document.createRange();
    range.selectNodeContents(el);
    const { height } = range.getBoundingClientRect();
    if (height > 0 && height < parseFloat(getComputedStyle(el).fontSize) * 1.9) el.style.whiteSpace = "nowrap";
  }
}

function toJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/jpeg", quality));
}

/** A page standing in a social frame: a soft, blurred copy of itself behind, a shadow, and (for stories) the brand line. */
async function inFrame(page: Blob, frame: Frame, brand: boolean): Promise<Blob> {
  const bmp = await createImageBitmap(page);
  const canvas = document.createElement("canvas");
  canvas.width = frame.width;
  canvas.height = frame.height;
  const ctx = canvas.getContext("2d")!;
  // Blur that works in every browser: shrink to a few pixels, then stretch back up smoothly.
  const tiny = document.createElement("canvas");
  tiny.width = 9;
  tiny.height = 16;
  tiny.getContext("2d")!.drawImage(bmp, 0, bmp.height * 0.2, bmp.width, bmp.height * 0.6, 0, 0, 9, 16);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(tiny, 0, 0, frame.width, frame.height);
  ctx.fillStyle = "rgb(20 24 30 / 0.4)";
  ctx.fillRect(0, 0, frame.width, frame.height);
  const { x, y, w, h } = frame.page;
  ctx.save();
  ctx.shadowColor = "rgb(0 0 0 / 0.5)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 14;
  ctx.drawImage(bmp, x, y, w, h);
  ctx.restore();
  if (brand) {
    ctx.fillStyle = "#ffffff";
    ctx.font = "600 30px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Made with Wanderslate", frame.width / 2, y + h + 64);
  }
  bmp.close();
  const blob = await toJpeg(canvas, 0.9);
  canvas.width = canvas.height = 0;
  return blob;
}
