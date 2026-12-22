import "server-only";

import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { inFolders } from "@/lib/account-rules";

// BUCKET_NAME / BUCKET_REGION come from the Amplify s3 integration when deployed,
// and from .env.local when running locally.
let s3: S3Client | undefined;
function client() {
  if (!s3) s3 = new S3Client({ region: process.env.BUCKET_REGION });
  return s3;
}
function bucket() {
  const name = process.env.BUCKET_NAME;
  if (!name) throw new Error("BUCKET_NAME is not set");
  return name;
}

export function storageConfigured() {
  return Boolean(process.env.BUCKET_NAME && process.env.BUCKET_REGION);
}

/** Every photo key lives under the owner's own prefix. */
export function photoKey(userId: string, sceneId: string) {
  return `photos/${userId}/${sceneId}/${crypto.randomUUID()}.jpg`;
}
/** `owners` is the person's own id, plus any guest ids they used before adding an email (server/account.ts). */
export function keyBelongsTo(key: string, owners: string[], sceneId: string) {
  return owners.some((o) => key.startsWith(`photos/${o}/${sceneId}/`)) && /^[\w/-]+\.jpg$/.test(key);
}

/** The small review copy (≤1024px) sits next to the full photo. It feeds the director and thumbnails. */
export function smallKey(key: string) {
  return key.replace(/\.jpg$/, "-sm.jpg");
}

/** Reads a whole (small) object into memory. Callers check its size first. */
export async function readObject(key: string): Promise<Uint8Array> {
  const res = await client().send(new GetObjectCommand({ Bucket: bucket(), Key: key }));
  return res.Body!.transformToByteArray();
}

/** A 5-minute upload link for exactly this many bytes: storage refuses any other size, so a link can't store big files. */
export async function presignUpload(key: string, contentType: string, bytes: number) {
  return getSignedUrl(client(), new PutObjectCommand({ Bucket: bucket(), Key: key, ContentType: contentType, ContentLength: bytes }), {
    expiresIn: 300,
    signableHeaders: new Set(["content-length", "content-type"]),
  });
}

export async function presignView(key: string) {
  return getSignedUrl(client(), new GetObjectCommand({ Bucket: bucket(), Key: key }), { expiresIn: 3600 });
}

/** Server-made files only (AI page art). */
export async function putObject(key: string, body: Uint8Array, contentType: string) {
  await client().send(new PutObjectCommand({ Bucket: bucket(), Key: key, Body: body, ContentType: contentType, CacheControl: "public, max-age=31536000, immutable" }));
}

export async function headObject(key: string) {
  return client().send(new HeadObjectCommand({ Bucket: bucket(), Key: key }));
}

/** Reads the first bytes of a JPEG and reports whether it still carries an EXIF block. */
export async function hasExif(key: string): Promise<boolean> {
  const res = await client().send(new GetObjectCommand({ Bucket: bucket(), Key: key, Range: "bytes=0-65535" }));
  const bytes = Buffer.from(await res.Body!.transformToByteArray());
  // APP1 marker (FFE1) followed by "Exif\0\0"
  for (let i = 2; i < bytes.length - 10; i++) {
    if (bytes[i] === 0xff && bytes[i + 1] === 0xe1 && bytes.subarray(i + 4, i + 10).toString("latin1") === "Exif\0\0") return true;
  }
  return false;
}

export async function deleteObject(key: string) {
  await client().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
}

/**
 * Removes every stored copy of the user's photos: the full photo and its small copy. The bucket has never had
 * versioning, so a successful delete is permanent. Keys outside the owner's folders are never touched.
 * Returns how many photos may still have a copy, so callers keep their records and say so honestly.
 */
export async function removePhotoFiles(owners: string[], keys: string[]): Promise<{ failed: number }> {
  const mine = keys.filter((k) => inFolders(k, owners));
  const results = await Promise.all(
    mine.map(async (key) => (await Promise.allSettled([deleteObject(key), deleteObject(smallKey(key))])).every((r) => r.status === "fulfilled")),
  );
  return { failed: results.filter((ok) => !ok).length };
}
