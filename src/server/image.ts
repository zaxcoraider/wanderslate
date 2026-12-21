import "server-only";

import jpeg from "jpeg-js";
import { PNG } from "pngjs";
import UPNG from "upng-js";

// Shrinks AI page art into a small JPEG. Pure JavaScript, so it runs the same on any server.
// Used only on generated art, never on people's photos (those are never edited).

type Raw = { width: number; height: number; data: Uint8Array };

function decode(bytes: Uint8Array): Raw {
  const buf = Buffer.from(bytes);
  if (buf[0] === 0x89 && buf[1] === 0x50) {
    const png = PNG.sync.read(buf);
    return { width: png.width, height: png.height, data: png.data };
  }
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    const j = jpeg.decode(buf, { useTArray: true, maxMemoryUsageInMB: 256 });
    return { width: j.width, height: j.height, data: j.data };
  }
  throw new Error("art: not a PNG or JPEG");
}

/** Box-average downscale (good quality for shrinking); transparent pixels become white. */
function shrink(src: Raw, maxW: number): Raw {
  const scale = Math.min(1, maxW / src.width);
  const width = Math.max(1, Math.round(src.width * scale));
  const height = Math.max(1, Math.round(src.height * scale));
  const out = new Uint8Array(width * height * 4);
  const sx = src.width / width;
  const sy = src.height / height;
  for (let y = 0; y < height; y++) {
    const y0 = Math.floor(y * sy);
    const y1 = Math.max(y0 + 1, Math.floor((y + 1) * sy));
    for (let x = 0; x < width; x++) {
      const x0 = Math.floor(x * sx);
      const x1 = Math.max(x0 + 1, Math.floor((x + 1) * sx));
      let r = 0,
        g = 0,
        b = 0,
        n = 0;
      for (let yy = y0; yy < y1; yy++) {
        for (let xx = x0; xx < x1; xx++) {
          const i = (yy * src.width + xx) * 4;
          const a = src.data[i + 3]! / 255;
          r += src.data[i]! * a + 255 * (1 - a);
          g += src.data[i + 1]! * a + 255 * (1 - a);
          b += src.data[i + 2]! * a + 255 * (1 - a);
          n++;
        }
      }
      const o = (y * width + x) * 4;
      out[o] = r / n;
      out[o + 1] = g / n;
      out[o + 2] = b / n;
      out[o + 3] = 255;
    }
  }
  return { width, height, data: out };
}

/** PNG or JPEG in, a JPEG no wider than maxW out. */
export function toJpeg(bytes: Uint8Array, maxW: number, quality = 82): { jpeg: Uint8Array; width: number; height: number } {
  const small = shrink(decode(bytes), maxW);
  const enc = jpeg.encode({ width: small.width, height: small.height, data: Buffer.from(small.data) }, quality);
  return { jpeg: new Uint8Array(enc.data), width: small.width, height: small.height };
}

/**
 * Sticker cut-out: the plain white background around a sticker becomes transparent (flood fill from
 * the edges, so white inside the drawing stays), then the picture is trimmed to the sticker. PNG out.
 */
export function stickerCutout(bytes: Uint8Array, maxW: number): Uint8Array {
  const img = shrink(decode(bytes), maxW);
  const { width: w, height: h, data } = img;
  const light = (i: number) => {
    const r = data[i]!,
      g = data[i + 1]!,
      b = data[i + 2]!;
    return Math.min(r, g, b) >= 226 && Math.max(r, g, b) - Math.min(r, g, b) <= 18;
  };
  const clear = new Uint8Array(w * h);
  const stack: number[] = [];
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
  while (stack.length) {
    const p = stack.pop()!;
    if (clear[p] || !light(p * 4)) continue;
    clear[p] = 1;
    const x = p % w,
      y = (p - x) / w;
    if (x > 0) stack.push(p - 1);
    if (x < w - 1) stack.push(p + 1);
    if (y > 0) stack.push(p - w);
    if (y < h - 1) stack.push(p + w);
  }
  let minX = w,
    minY = h,
    maxX = -1,
    maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (clear[p]) {
        data[p * 4 + 3] = 0;
        continue;
      }
      // Soften the edge: a pixel next to the cleared background fades a little.
      const edge = (x > 0 && clear[p - 1]) || (x < w - 1 && clear[p + 1]) || (y > 0 && clear[p - w]) || (y < h - 1 && clear[p + w]);
      if (edge) data[p * 4 + 3] = 170;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < 0) throw new Error("art: sticker is empty");
  const pad = 4;
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(w - 1, maxX + pad);
  maxY = Math.min(h - 1, maxY + pad);
  const out = new PNG({ width: maxX - minX + 1, height: maxY - minY + 1 });
  for (let y = minY; y <= maxY; y++) {
    const from = (y * w + minX) * 4;
    Buffer.from(data.buffer, data.byteOffset + from, (maxX - minX + 1) * 4).copy(out.data, (y - minY) * out.width * 4);
  }
  return smallPng(out.data, out.width, out.height);
}

/** A 256-colour PNG with transparency: about a quarter of the size, and looks the same at sticker size. */
export function smallPng(rgba: Uint8Array, width: number, height: number): Uint8Array {
  const copy = new Uint8Array(rgba); // UPNG wants its own ArrayBuffer of exactly this image
  return new Uint8Array(UPNG.encode([copy.buffer], width, height, 256));
}
