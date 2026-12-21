// A small PDF writer for storybook exports: one JPEG per page, nothing else.
// Each page image is stored as-is (DCTDecode), so the PDF is as sharp as the pictures we made.

export type PdfImage = { jpeg: Uint8Array; width: number; height: number };

/** "a5": the book itself, one page per A5 sheet, edge to edge. "a4": for a home printer, centred with white margins. */
export type PdfPaper = "a5" | "a4";

const MM = 72 / 25.4; // points per millimetre
export const PAPER: Record<PdfPaper, { w: number; h: number; margin: number }> = {
  a5: { w: 148 * MM, h: 210 * MM, margin: 0 },
  a4: { w: 210 * MM, h: 297 * MM, margin: 15 * MM },
};

/** Where a page picture sits on the sheet (points, PDF origin bottom-left): as big as fits inside the margins, centred. */
export function placeOnSheet(paper: PdfPaper, imgW: number, imgH: number) {
  const { w, h, margin } = PAPER[paper];
  const scale = Math.min((w - 2 * margin) / imgW, (h - 2 * margin) / imgH);
  const dw = imgW * scale;
  const dh = imgH * scale;
  return { x: (w - dw) / 2, y: (h - dh) / 2, w: dw, h: dh };
}

const num = (n: number) => (Math.round(n * 100) / 100).toString();

export function buildPdf(images: PdfImage[], paper: PdfPaper, title: string): Uint8Array {
  if (images.length === 0) throw new Error("A PDF needs at least one page");
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let size = 0;
  const push = (b: Uint8Array) => {
    chunks.push(b);
    size += b.length;
  };
  const text = (s: string) => push(enc.encode(s));

  // Object numbers: 1 catalog, 2 page tree, 3 info, then per page: page, image, content.
  const pageObj = (i: number) => 4 + i * 3;
  const count = 3 + images.length * 3;
  const obj = (n: number, body: () => void) => {
    offsets[n] = size;
    text(`${n} 0 obj\n`);
    body();
    text("\nendobj\n");
  };

  text("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  const { w: sheetW, h: sheetH } = PAPER[paper];
  obj(1, () => text("<< /Type /Catalog /Pages 2 0 R >>"));
  obj(2, () => text(`<< /Type /Pages /Count ${images.length} /Kids [${images.map((_, i) => `${pageObj(i)} 0 R`).join(" ")}] >>`));
  obj(3, () => text(`<< /Title ${pdfString(title)} /Producer (Wanderslate) >>`));
  images.forEach((img, i) => {
    const p = pageObj(i);
    const at = placeOnSheet(paper, img.width, img.height);
    const content = `q ${num(at.w)} 0 0 ${num(at.h)} ${num(at.x)} ${num(at.y)} cm /Im0 Do Q`;
    obj(p, () =>
      text(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(sheetW)} ${num(sheetH)}] /Resources << /XObject << /Im0 ${p + 1} 0 R >> >> /Contents ${p + 2} 0 R >>`),
    );
    obj(p + 1, () => {
      text(`<< /Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.jpeg.length} >>\nstream\n`);
      push(img.jpeg);
      text("\nendstream");
    });
    obj(p + 2, () => text(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
  });

  const xref = size;
  text(`xref\n0 ${count + 1}\n0000000000 65535 f \n`);
  for (let n = 1; n <= count; n++) text(`${String(offsets[n]).padStart(10, "0")} 00000 n \n`);
  text(`trailer\n<< /Size ${count + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

/** A PDF text string: plain ASCII kept, everything else as UTF-16 hex so any title is safe. */
export function pdfString(s: string): string {
  if (/^[\x20-\x7E]*$/.test(s)) return `(${s.replace(/[\\()]/g, (c) => `\\${c}`)})`;
  let hex = "FEFF";
  for (let i = 0; i < s.length; i++) hex += s.charCodeAt(i).toString(16).padStart(4, "0").toUpperCase();
  return `<${hex}>`;
}
