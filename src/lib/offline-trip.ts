"use client";

// "Save for offline": a copy of one trip on this phone, so the storyboard and every shot card open with no signal.
// Words and numbers go in localStorage; pages and pictures go in the browser's Cache Storage, which the offline
// helper (public/sw.js) serves when the network fails. Nothing leaves the phone. "Remove" deletes all of it.
import type { Preview } from "@/components/landmark-preview";
import type { DiaryRow, SceneRow } from "@/lib/types";

export const TRIPS_CACHE = "wanderslate-trips"; // same names as public/sw.js
const STATIC_CACHE = "wanderslate-static-v1";
const INDEX = "wanderslate:offline-index";
const tripKey = (id: string) => "wanderslate:offline:" + id;

/** What /api/photos?scene_id= answers: the latest take, take history, note and extras. */
export type SceneTakes = {
  photo: { id: string; url: string } | null;
  takes: number;
  history?: { photoId: string; number: number; url: string }[];
  note?: { verdict: "approve" | "retake" | null; note: string; score?: number | null; tips?: string[] } | null;
  extras?: { id: string; url: string }[];
};

export type OfflineTrip = {
  v: 1;
  savedAt: string;
  diary: DiaryRow;
  scenes: SceneRow[];
  photos: Record<string, string>;
  previews: Record<string, Preview>;
  takes: Record<string, SceneTakes>;
  /** Every cached address, so Remove can delete exactly these. */
  cached: string[];
};

export type OfflineIndexEntry = { id: string; title: string; savedAt: string; scenes: number };

export function offlineIndex(): OfflineIndexEntry[] {
  try {
    const list = JSON.parse(localStorage.getItem(INDEX) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function readOfflineTrip(id: string): OfflineTrip | null {
  try {
    const trip = JSON.parse(localStorage.getItem(tripKey(id)) ?? "null");
    return trip?.v === 1 ? (trip as OfflineTrip) : null;
  } catch {
    return null;
  }
}

/** Keeps the saved copy's words up to date after a change made with signal (a kept take, a rewrite). */
export function refreshOfflineTrip(id: string, change: Partial<Pick<OfflineTrip, "diary" | "scenes" | "photos">>) {
  const trip = readOfflineTrip(id);
  if (!trip) return;
  try {
    localStorage.setItem(tripKey(id), JSON.stringify({ ...trip, ...change }));
  } catch {}
}

/**
 * Does our site answer right now? Phones and laptops often say "online" with no real connection (weak signal,
 * a hotel Wi-Fi login page, a VPN), so a failure is double-checked with a tiny request before showing the copy
 * saved on the phone.
 */
export async function reachable(): Promise<boolean> {
  try {
    await fetch(`/sw.js?ping=${Date.now()}`, { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout(4000) });
    return true;
  } catch {
    return false;
  }
}

/** True when the request failed for lack of signal (not a server answer). */
export function isOffline(err?: unknown) {
  return (typeof navigator !== "undefined" && !navigator.onLine) || err instanceof TypeError;
}

async function json<T>(url: string): Promise<T | null> {
  const res = await fetch(url).catch(() => null);
  const body = res?.ok ? await res.json().catch(() => null) : null;
  return body?.ok ? (body as T) : null;
}

/**
 * Saves the trip: the storyboard and each shooting page (with the app code they need), landmark pictures and maps,
 * kept photos and the latest takes. progress(done, total) for the button label. Throws when storage is full.
 */
export async function saveTripOffline(diary: DiaryRow, scenes: SceneRow[], progress: (done: number, total: number) => void): Promise<OfflineTrip> {
  if (!("caches" in window)) throw new Error("This browser can't save pages for offline.");
  const id = diary.id;
  const [kept, previews, ...takes] = await Promise.all([
    json<{ photos: Record<string, string> }>(`/api/diaries/${id}/kept`),
    json<{ previews: Record<string, Preview> }>(`/api/diaries/${id}/previews`),
    ...scenes.map((s) => json<SceneTakes>(`/api/photos?scene_id=${s.id}`)),
  ]);
  const takesByScene: Record<string, SceneTakes> = {};
  scenes.forEach((s, i) => {
    if (takes[i]) takesByScene[s.id] = takes[i]!;
  });

  const pages = [`/trips/${id}`, ...scenes.map((s) => `/trips/${id}/shoot/${s.id}`)];
  // My trips opens offline too (it then lists the trips saved on this phone). Shared by all saved trips, so it
  // isn't in this trip's "cached" list and stays when one trip is removed.
  const list = await fetch("/trips", { credentials: "same-origin" }).catch(() => null);
  const pictures = new Set<string>();
  for (const s of scenes) {
    const p = previews?.previews[s.id];
    if (p) pictures.add("photo" in p ? p.photo.url : `/api/scenes/${s.id}/map`);
    const t = takesByScene[s.id];
    if (t?.photo) pictures.add(t.photo.url);
    t?.history?.forEach((h) => pictures.add(h.url));
    t?.extras?.forEach((x) => pictures.add(x.url));
  }
  Object.values(kept?.photos ?? {}).forEach((u) => pictures.add(u));

  const old = readOfflineTrip(id);
  const trips = await caches.open(TRIPS_CACHE);
  const statics = await caches.open(STATIC_CACHE);
  const code = new Set<string>();
  if (list?.ok) {
    // My trips' own code too, or the saved page can't start with no signal after an update.
    for (const m of (await list.clone().text()).matchAll(/\/_next\/static\/[^"'\\\s)]+/g)) code.add(m[0]);
    await trips.put("/trips", list);
  }
  for (const url of old?.cached ?? []) await trips.delete(url, { ignoreSearch: true });

  const total = pages.length + pictures.size;
  let done = 0;
  const cached: string[] = [];
  for (const page of pages) {
    const res = await fetch(page, { credentials: "same-origin" });
    if (!res.ok) throw new Error("Couldn't save the trip pages. Check your signal and try again.");
    const html = await res.clone().text();
    for (const m of html.matchAll(/\/_next\/static\/[^"'\\\s)]+/g)) code.add(m[0]);
    await trips.put(page, res);
    cached.push(page);
    progress(++done, total);
  }
  for (const src of code) {
    if (!(await statics.match(src))) {
      const res = await fetch(src).catch(() => null);
      if (res?.ok) await statics.put(src, res);
    }
  }
  for (const url of pictures) {
    const res = await fetch(url, { mode: "cors", credentials: url.startsWith("/") ? "same-origin" : "omit" }).catch(() => null);
    if (res?.ok) {
      await trips.put(url, res);
      cached.push(url);
    }
    progress(++done, total);
  }

  const trip: OfflineTrip = {
    v: 1,
    savedAt: new Date().toISOString(),
    diary,
    scenes,
    photos: kept?.photos ?? {},
    previews: previews?.previews ?? {},
    takes: takesByScene,
    cached,
  };
  localStorage.setItem(tripKey(id), JSON.stringify(trip));
  const index = offlineIndex().filter((e) => e.id !== id);
  localStorage.setItem(INDEX, JSON.stringify([{ id, title: diary.title, savedAt: trip.savedAt, scenes: scenes.length }, ...index].slice(0, 10)));
  return trip;
}

/** Deletes the saved copy of a trip: its words, pages and pictures. */
export async function removeOfflineTrip(id: string) {
  const trip = readOfflineTrip(id);
  if (trip && "caches" in window) {
    const trips = await caches.open(TRIPS_CACHE);
    for (const url of trip.cached) await trips.delete(url, { ignoreSearch: true });
  }
  try {
    localStorage.removeItem(tripKey(id));
    localStorage.setItem(INDEX, JSON.stringify(offlineIndex().filter((e) => e.id !== id)));
  } catch {}
}
