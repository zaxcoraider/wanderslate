import "server-only";

import { createHash } from "node:crypto";
import { isFreeLicence, isPhotoFile, namesMatch } from "@/lib/landmark-match";
import { WIKI_TIMEOUT_MS, WIKI_USER_AGENT } from "./config";
import { presignView, putObject, readObject, storageConfigured } from "./storage";

/** A real photo of the stop with its credit, or "none" (the storyboard then shows a small map instead). */
export type LandmarkPhoto = { kind: "photo"; key: string; credit: string; licence: string; source: string } | { kind: "none" };
export type PhotoView = { url: string; credit: string; licence: string; source: string };

const API = "https://en.wikipedia.org/w/api.php";
const MAX_BYTES = 1_500_000;

/**
 * Looks up a stop once and keeps the answer in S3 (previews/), including "no photo", so Wikipedia is asked
 * once per landmark however often the storyboard opens. Only landmark names and positions are sent.
 */
export async function landmarkPhoto(name: string, lat: number, lng: number): Promise<LandmarkPhoto> {
  if (!storageConfigured()) return { kind: "none" };
  const id = createHash("sha256")
    .update(JSON.stringify({ v: 1, name: name.trim().toLowerCase(), lat: lat.toFixed(4), lng: lng.toFixed(4) }))
    .digest("hex")
    .slice(0, 32);
  const metaKey = `previews/${id}.json`;
  try {
    return JSON.parse(new TextDecoder().decode(await readObject(metaKey))) as LandmarkPhoto;
  } catch {
    // not looked up yet
  }
  let found: LandmarkPhoto = { kind: "none" };
  try {
    found = await lookUp(name, lat, lng, `previews/${id}.jpg`);
  } catch (err) {
    // Network trouble: don't remember a miss, try again next time.
    console.error("landmark photo lookup failed", err);
    return { kind: "none" };
  }
  await putObject(metaKey, new TextEncoder().encode(JSON.stringify(found)), "application/json").catch(() => {});
  return found;
}

export async function viewPhoto(p: LandmarkPhoto): Promise<PhotoView | null> {
  return p.kind === "photo" ? { url: await presignView(p.key), credit: p.credit, licence: p.licence, source: p.source } : null;
}

async function wiki(params: Record<string, string>) {
  const res = await fetch(`${API}?${new URLSearchParams({ format: "json", formatversion: "2", ...params })}`, {
    headers: { "user-agent": WIKI_USER_AGENT },
    signal: AbortSignal.timeout(WIKI_TIMEOUT_MS),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`wikipedia answered ${res.status}`);
  return res.json();
}

async function lookUp(name: string, lat: number, lng: number, photoKey: string): Promise<LandmarkPhoto> {
  const near = await wiki({
    action: "query",
    generator: "geosearch",
    ggscoord: `${lat}|${lng}`,
    ggsradius: "300",
    ggslimit: "10",
    prop: "pageimages",
    piprop: "name",
  });
  const pages = ((near?.query?.pages ?? []) as { title: string; index?: number; pageimage?: string }[]).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  const page = pages.find((p) => p.pageimage && isPhotoFile(p.pageimage) && namesMatch(name, p.title));
  if (!page?.pageimage) return { kind: "none" };

  const info = await wiki({
    action: "query",
    titles: "File:" + page.pageimage,
    prop: "imageinfo",
    iiprop: "url|extmetadata",
    iiurlwidth: "800",
    iiextmetadatafilter: "Artist|LicenseShortName",
  });
  const image = info?.query?.pages?.[0]?.imageinfo?.[0] as
    | { thumburl?: string; descriptionurl?: string; extmetadata?: Record<string, { value?: string }> }
    | undefined;
  const licence = plain(image?.extmetadata?.LicenseShortName?.value ?? "");
  const credit = plain(image?.extmetadata?.Artist?.value ?? "").slice(0, 80) || "Wikimedia Commons contributor";
  const thumb = image?.thumburl ? new URL(image.thumburl) : null;
  if (!thumb || thumb.protocol !== "https:" || !thumb.hostname.endsWith(".wikimedia.org") || !isFreeLicence(licence)) return { kind: "none" };

  const res = await fetch(thumb, { headers: { "user-agent": WIKI_USER_AGENT }, signal: AbortSignal.timeout(WIKI_TIMEOUT_MS) });
  const size = Number(res.headers.get("content-length") ?? 0);
  if (!res.ok || res.headers.get("content-type") !== "image/jpeg" || size > MAX_BYTES) return { kind: "none" };
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.length > MAX_BYTES || bytes[0] !== 0xff || bytes[1] !== 0xd8) return { kind: "none" };
  await putObject(photoKey, bytes, "image/jpeg");
  const source = image?.descriptionurl && /^https:\/\/[\w.]+\.wikipedia\.org\/|^https:\/\/commons\.wikimedia\.org\//.test(image.descriptionurl) ? image.descriptionurl : "https://commons.wikimedia.org/";
  return { kind: "photo", key: photoKey, credit, licence, source };
}

/** Wikimedia credits come as HTML: keep the words only. */
function plain(html: string) {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&[#\w]+;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
