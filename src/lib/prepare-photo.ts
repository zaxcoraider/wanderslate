"use client";

import { PHOTO_MAX_BYTES, PHOTO_TYPES } from "./schemas";

const MAX_EDGE = 2048;

export type PreparedPhoto = { blob: Blob; width: number; height: number };

/**
 * Resizes a photo to at most 2048px on the long edge and re-encodes it as JPEG.
 * Drawing to a canvas drops all metadata, so EXIF (including GPS) never leaves the phone.
 * Only the pixels are resized; nothing about the photo is edited.
 */
export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  if (!(PHOTO_TYPES as readonly string[]).includes(file.type)) throw new PhotoError("That file isn't a photo. Upload a JPG or PNG under 10 MB.");
  if (file.size > PHOTO_MAX_BYTES * 3) throw new PhotoError("That photo is too large. Upload a JPG or PNG under 10 MB.");

  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new PhotoError("Your browser couldn't read that photo. Try another one.");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
  if (!blob) throw new PhotoError("Your browser couldn't read that photo. Try another one.");
  if (blob.size > PHOTO_MAX_BYTES) throw new PhotoError("That photo is too large. Upload a JPG or PNG under 10 MB.");
  return { blob, width, height };
}

export class PhotoError extends Error {}
