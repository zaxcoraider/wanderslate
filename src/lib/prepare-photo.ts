"use client";

import { PHOTO_MAX_BYTES, PHOTO_TYPES } from "./schemas";

const MAX_EDGE = 2048;
/** The review copy the director checks (and thumbnails use). */
const SMALL_EDGE = 1024;

export type PreparedPhoto = {
  blob: Blob;
  small: Blob;
  width: number;
  height: number;
};

/**
 * Also makes a small review copy (≤1024px) for the director's note.
 * Resizes a photo to at most 2048px on the long edge and re-encodes it as JPEG.
 * Drawing to a canvas drops all metadata, so EXIF (including GPS) never leaves the phone.
 * Only the pixels are resized; nothing about the photo is edited.
 */
export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  if (!(PHOTO_TYPES as readonly string[]).includes(file.type))
    throw new PhotoError(
      "That file isn't a photo. Upload a JPG or PNG under 10 MB.",
    );
  if (file.size > PHOTO_MAX_BYTES * 3)
    throw new PhotoError(
      "That photo is too large. Upload a JPG or PNG under 10 MB.",
    );

  const bitmap = await createImageBitmap(file, {
    imageOrientation: "from-image",
  });
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  try {
    const blob = await encode(bitmap, width, height, 0.86);
    const smallScale = Math.min(1, SMALL_EDGE / Math.max(width, height));
    const small = await encode(
      bitmap,
      Math.round(width * smallScale),
      Math.round(height * smallScale),
      0.8,
    );
    if (blob.size > PHOTO_MAX_BYTES)
      throw new PhotoError(
        "That photo is too large. Upload a JPG or PNG under 10 MB.",
      );
    return { blob, small, width, height };
  } finally {
    bitmap.close();
  }
}

async function encode(
  bitmap: ImageBitmap,
  width: number,
  height: number,
  quality: number,
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx)
    throw new PhotoError(
      "Your browser couldn't read that photo. Try another one.",
    );
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", quality),
  );
  if (!blob)
    throw new PhotoError(
      "Your browser couldn't read that photo. Try another one.",
    );
  // Some browsers (newer iPhone Safari) write a small metadata block even into a canvas image.
  // Cut every APP1 block (EXIF and XMP) so nothing but pixels leaves the phone.
  return new Blob([stripMetadata(new Uint8Array(await blob.arrayBuffer()))], {
    type: "image/jpeg",
  });
}

/** Removes APP1 segments (EXIF, XMP) from a JPEG, keeping everything else byte for byte. */
export function stripMetadata(jpeg: Uint8Array): Uint8Array<ArrayBuffer> {
  if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8) return new Uint8Array(jpeg);
  const keep: Uint8Array[] = [jpeg.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= jpeg.length && jpeg[i] === 0xff) {
    const marker = jpeg[i + 1]!;
    // Start of scan: the rest is image data.
    if (marker === 0xda) break;
    const length = (jpeg[i + 2]! << 8) | jpeg[i + 3]!;
    const end = i + 2 + length;
    if (length < 2 || end > jpeg.length) break;
    if (marker !== 0xe1) keep.push(jpeg.subarray(i, end));
    i = end;
  }
  keep.push(jpeg.subarray(i));
  const out = new Uint8Array(keep.reduce((n, k) => n + k.length, 0));
  let o = 0;
  for (const k of keep) {
    out.set(k, o);
    o += k.length;
  }
  return out;
}

export class PhotoError extends Error {
  /** retryable: the same photo may work if sent again (a dropped connection), unlike a rejected file or a limit. */
  constructor(
    message: string,
    readonly retryable = false,
  ) {
    super(message);
  }
}
