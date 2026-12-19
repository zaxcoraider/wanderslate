"use client";

import { useSyncExternalStore } from "react";

// The trip you opened last, kept on this device only, so the navigation can take you back to it.
const KEY = "wanderslate:current-trip";
const EVENT = "wanderslate:current-trip";
export type CurrentTrip = { id: string; title: string };

let cache: { raw: string | null; value: CurrentTrip | null } = { raw: null, value: null };
function read(): CurrentTrip | null {
  const raw = localStorage.getItem(KEY);
  if (raw !== cache.raw) {
    let value: CurrentTrip | null = null;
    try {
      const v = JSON.parse(raw ?? "null") as CurrentTrip | null;
      if (v && typeof v.id === "string" && typeof v.title === "string") value = v;
    } catch {
      /* ignore a damaged value */
    }
    cache = { raw, value };
  }
  return cache.value;
}
function subscribe(cb: () => void) {
  addEventListener(EVENT, cb);
  addEventListener("storage", cb);
  return () => {
    removeEventListener(EVENT, cb);
    removeEventListener("storage", cb);
  };
}

export function setCurrentTrip(trip: CurrentTrip | null) {
  if (trip) localStorage.setItem(KEY, JSON.stringify({ id: trip.id, title: trip.title.slice(0, 80) }));
  else localStorage.removeItem(KEY);
  dispatchEvent(new Event(EVENT));
}

/** Forget the remembered trip if it is this one (deleted, or not found). */
export function forgetTrip(id: string) {
  if (read()?.id === id) setCurrentTrip(null);
}

export function useCurrentTrip(): CurrentTrip | null {
  return useSyncExternalStore(subscribe, read, () => null);
}
