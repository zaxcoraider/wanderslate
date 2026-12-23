import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPdf, pdfString, placeOnSheet, PAPER } from "../src/lib/export-pdf";
import { buildZip, crc32 } from "../src/lib/export-zip";
import { CAROUSEL_MAX, fileName, pagesFor, PAGE_RATIO, sizeLabel, slug, squareFrame, storyFrame } from "../src/lib/export-formats";

const fakeJpeg = (n: number) => Uint8Array.from({ length: n }, (_, i) => (i * 7) & 0xff);
const latin1 = (b: Uint8Array) => Array.from(b, (c) => String.fromCharCode(c)).join("");

test("pdf: every xref offset points at its object, pages are the right paper size", () => {
  const pdf = buildPdf(
    [
      { jpeg: fakeJpeg(500), width: 1748, height: 2480 },
      { jpeg: fakeJpeg(300), width: 1748, height: 2480 },
    ],
    "a5",
    "Kyoto: The Missing Lantern",
  );
  const s = latin1(pdf);
  assert.ok(s.startsWith("%PDF-1.4"));
  assert.ok(s.trimEnd().endsWith("%%EOF"));
  const startxref = Number(/startxref\n(\d+)/.exec(s)![1]);
  assert.ok(s.slice(startxref).startsWith("xref\n0 10\n"));
  const entries = s.slice(startxref).split("\n").slice(3, 12);
  entries.forEach((line, k) => {
    const off = Number(line.slice(0, 10));
    assert.ok(s.slice(off).startsWith(`${k + 1} 0 obj`), `object ${k + 1}`);
  });
  assert.equal((s.match(/\/Type \/Page /g) ?? []).length, 2);
  assert.ok(s.includes("/MediaBox [0 0 419.53 595.28]"));
  assert.ok(s.includes("/Length 500 >>"));
  assert.ok(s.includes("/Title (Kyoto: The Missing Lantern)"));
});

test("pdf: A4 print keeps margins and centres the page", () => {
  const at = placeOnSheet("a4", 1748, 2480);
  const { w, h, margin } = PAPER.a4;
  assert.ok(at.x >= margin - 0.01 && at.y >= margin - 0.01);
  assert.ok(Math.abs(at.x * 2 + at.w - w) < 0.01);
  assert.ok(Math.abs(at.y * 2 + at.h - h) < 0.01);
  const a5 = placeOnSheet("a5", 1748, 2480);
  assert.ok(Math.abs(a5.w - PAPER.a5.w) < 1 && a5.x >= 0);
});

test("pdf: titles with accents or brackets stay valid", () => {
  assert.equal(pdfString("A (b) \\ c"), "(A \\(b\\) \\\\ c)");
  assert.equal(pdfString("Café"), "<FEFF00430061006600E9>");
  assert.throws(() => buildPdf([], "a5", "x"));
});

test("zip: known CRC and a readable layout", () => {
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
  const a = fakeJpeg(100);
  const b = fakeJpeg(40);
  const zip = buildZip([
    { name: "a.jpg", data: a },
    { name: "b.jpg", data: b },
  ]);
  const v = new DataView(zip.buffer);
  assert.equal(v.getUint32(0, true), 0x04034b50);
  const end = zip.length - 22;
  assert.equal(v.getUint32(end, true), 0x06054b50);
  assert.equal(v.getUint16(end + 10, true), 2);
  const dirAt = v.getUint32(end + 16, true);
  assert.equal(v.getUint32(dirAt, true), 0x02014b50);
  assert.equal(dirAt, 30 + 5 + 100 + 30 + 5 + 40);
  // Second file's local header sits where the central directory says.
  const second = dirAt + 46 + 5;
  assert.equal(v.getUint32(second + 42, true), 30 + 5 + 100);
  assert.equal(v.getUint32(second + 16, true), crc32(b));
});

test("frames: pages keep the A5 shape and stay inside the frame (story clear of Instagram's top and bottom bars)", () => {
  for (const f of [storyFrame(), squareFrame()]) {
    assert.ok(Math.abs(f.page.w / f.page.h - PAGE_RATIO) < 0.002);
    assert.ok(f.page.x >= 0 && f.page.y >= 0 && f.page.x + f.page.w <= f.width && f.page.y + f.page.h <= f.height);
  }
  const s = storyFrame();
  assert.deepEqual([s.width, s.height], [1080, 1920]);
  assert.ok(s.page.y >= 200 && s.page.y + s.page.h + 70 <= 1920 - 200);
});

test("names, pages and sizes", () => {
  assert.equal(slug("Kyoto: The Missing Lantern!"), "kyoto-the-missing-lantern");
  assert.equal(slug("Café à Paris"), "cafe-a-paris");
  assert.equal(slug("東京"), "storybook");
  assert.equal(fileName("Kyoto", "pdf"), "kyoto.pdf");
  assert.equal(fileName("Kyoto", "print"), "kyoto-a4-print.pdf");
  assert.equal(fileName("Kyoto", "story"), "kyoto-stories.zip");
  assert.equal(fileName("Kyoto", "story", 2), "kyoto-story-03.jpg");
  assert.equal(fileName("Kyoto", "poster"), "kyoto-poster.jpg");
  assert.deepEqual(pagesFor("page", 10, 4), [4]);
  assert.deepEqual(pagesFor("page", 10, 40), [9]);
  assert.deepEqual(pagesFor("poster", 10, 4), [0]);
  assert.equal(pagesFor("pages", 30, 0).length, 30);
  assert.equal(pagesFor("square", 30, 0).length, CAROUSEL_MAX);
  assert.equal(sizeLabel(512), "1 KB");
  assert.equal(sizeLabel(3 * 1024 * 1024), "3.0 MB");
});

test("cover place name fits the panel: long words in wide fonts shrink, short names stay big", async () => {
  const { coverPlaceSize } = await import("../src/lib/book");
  const n = (s: string) => Number(s.match(/[\d.]+/)![0]);
  // ISTANBUL in Adventure's wide capitals used to be 13cqw and broke as ISTANB / UL.
  assert.ok(n(coverPlaceSize("Istanbul", "adventure")) * 8 * 0.77 <= 62);
  assert.ok(n(coverPlaceSize("Constantinople", "scifi")) * 14 * 0.82 <= 62);
  assert.equal(coverPlaceSize("Kyoto", "mystery"), "calc(17 * var(--u))");
  assert.equal(coverPlaceSize("Istanbul", "mystery"), "calc(13 * var(--u))");
});
