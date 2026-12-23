"use client";

import { fetchRetry } from "@/lib/retry";

import { useEffect, useState } from "react";
import { readOfflineTrip } from "@/lib/offline-trip";

export type Preview = { photo: { url: string; credit: string; licence: string; source: string } } | { map: true };

/** Landmark previews for a trip (credited photo or "map"), fetched once per page. */
export function useLandmarkPreviews(tripId: string, enabled: boolean) {
  const [previews, setPreviews] = useState<Record<string, Preview>>({});
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    fetchRetry(`/api/diaries/${tripId}/previews`)
      .then((r) => r.json())
      .then((json) => alive && json?.ok && setPreviews(json.previews ?? {}))
      // No signal: the pictures saved with the trip for offline, if any.
      .catch(() => alive && setPreviews(readOfflineTrip(tripId)?.previews ?? {}));
    return () => {
      alive = false;
    };
  }, [tripId, enabled]);
  return previews;
}

/** Image only (no credit line), for small spots like film strip frames. */
export function previewSrc(p: Preview | undefined, sceneId: string) {
  if (!p) return null;
  return "photo" in p ? p.photo.url : `/api/scenes/${sceneId}/map`;
}

/**
 * A wide picture of the stop: a real photo with its credit (free licence, Wikimedia Commons), or a street map
 * centred on the stop with a pin. Nothing while loading or when the stop has no position.
 */
export function LandmarkPreview({ preview, sceneId, name, label }: { preview: Preview | undefined; sceneId: string; name: string; label?: string }) {
  const [broken, setBroken] = useState(false);
  if (!preview || broken) return null;
  const photo = "photo" in preview ? preview.photo : null;
  return (
    <figure className="card overflow-hidden">
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element -- signed S3 link or owner-only map, not a static asset */}
        <img
          src={photo ? photo.url : `/api/scenes/${sceneId}/map`}
          alt={photo ? `Photo of ${name}` : `Map of the streets around ${name}`}
          loading="lazy"
          onError={() => setBroken(true)}
          className="aspect-[16/7] w-full object-cover"
        />
        {!photo && (
          <svg
            viewBox="0 0 24 32"
            width="24"
            height="32"
            aria-hidden
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full drop-shadow"
          >
            <path
              d="M12 1C6 1 1.5 5.5 1.5 11.3 1.5 19 12 31 12 31s10.5-12 10.5-19.7C22.5 5.5 18 1 12 1Z"
              fill="var(--color-tape)"
              stroke="var(--color-ontape)"
              strokeWidth="2"
            />
            <circle cx="12" cy="11.5" r="3.6" fill="var(--color-ontape)" />
          </svg>
        )}
        {label && <span className="absolute left-2 top-2 rounded-sm bg-slab px-2 py-0.5 text-xs font-bold text-onslab">{label}</span>}
      </div>
      <figcaption className="px-2 py-1 text-[11px] text-slate wrap-anywhere">
        {photo ? (
          <>
            Photo: {photo.credit} ·{" "}
            <a href={photo.source} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
              {photo.licence}, Wikimedia Commons
            </a>
          </>
        ) : (
          "No photo of this stop yet, so here's the map. Look for the name on signs nearby."
        )}
      </figcaption>
    </figure>
  );
}
