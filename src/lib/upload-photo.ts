"use client";

import { fetchRetry } from "@/lib/retry";

import { PhotoError, preparePhoto } from "@/lib/prepare-photo";

export type Prepared = Awaited<ReturnType<typeof preparePhoto>>;
export type Saved = { photo_id: string; kept?: boolean; view_url: string };

/** Prepares (JPEG, no EXIF), uploads both copies, then records the photo. Throws PhotoError with a sentence for people. */
export async function uploadPhoto(sceneId: string, file: File, kind: "take" | "extra", progress: (label: string) => void) {
  progress("Preparing your photo…");
  return sendPrepared(sceneId, await preparePhoto(file), kind, progress);
}

/** Uploads an already prepared photo (also used for photos that waited on the phone for signal). */
export async function sendPrepared(sceneId: string, prepared: Prepared, kind: "take" | "extra", progress: (label: string) => void) {
  progress("Uploading…");
  const link = await postJson("/api/photos/upload-url", {
    scene_id: sceneId,
    content_type: "image/jpeg",
    size: prepared.blob.size,
    small_size: prepared.small.size,
  });
  const total = prepared.blob.size + prepared.small.size;
  const sent = [0, 0];
  const tick = () => progress(`Uploading… ${Math.min(99, Math.round(((sent[0]! + sent[1]!) / total) * 100))}%`);
  // A PUT to the same signed link is safe to repeat: one more try each after a dropped connection.
  const put = async (url: string, body: Blob, i: 0 | 1) =>
    (await putWithProgress(url, body, (n) => ((sent[i] = n), tick()))) ||
    (navigator.onLine !== false && (await new Promise((r) => setTimeout(r, 1500)), (sent[i] = 0), await putWithProgress(url, body, (n) => ((sent[i] = n), tick()))));
  const puts = await Promise.all([put(link.url, prepared.blob, 0), put(link.small_url, prepared.small, 1)]);
  if (puts.some((okay) => !okay)) throw new PhotoError("The upload didn't finish. Check your connection and try again.", true);
  progress("Saving…");
  return postJson("/api/photos/confirm", {
    scene_id: sceneId,
    key: link.key,
    width: prepared.width,
    height: prepared.height,
    kind,
  }) as Promise<Saved>;
}

/** PUT to a signed S3 link with byte progress (fetch can't report upload progress). Resolves false on failure. */
function putWithProgress(url: string, body: Blob, onBytes: (n: number) => void) {
  return new Promise<boolean>((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("content-type", "image/jpeg");
    xhr.upload.onprogress = (e) => onBytes(e.loaded);
    xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300);
    xhr.onerror = xhr.onabort = xhr.ontimeout = () => resolve(false);
    xhr.timeout = 120_000;
    xhr.send(body);
  });
}

export async function postJson(url: string, body: unknown) {
  // Asking for an upload link and confirming an upload are both safe to repeat (confirm answers the same way twice).
  const res = await fetchRetry(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  // Worth sending again later: server trouble, an ended session, a daily limit. Not worth it: a refused photo.
  const temporary = res.status >= 500 || res.status === 401 || res.status === 408 || res.status === 429;
  if (!res.ok || !json?.ok) throw new PhotoError(json?.message ?? "Something went wrong. Try again.", temporary);
  return json;
}

