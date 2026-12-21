"use client";

import { useEffect, useState } from "react";

const known = new Map<string, string[] | null>();

/** Opening hours for the walk's stops (where Amazon Location lists them), asked once the walk has settled. */
export function useStopHours(tripId: string, ids: string[]): Record<string, string[] | null> {
  const [, bump] = useState(0);
  const missing = ids.filter((i) => !known.has(i));
  const key = missing.join("|");
  useEffect(() => {
    if (!key) return;
    let live = true;
    const timer = setTimeout(async () => {
      const res = await fetch(`/api/diaries/${tripId}/scout/hours`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ids: key.split("|").slice(0, 12) }),
      })
        .then((r) => r.json())
        .catch(() => null);
      if (!res?.ok) return;
      for (const [id, hours] of Object.entries(res.hours as Record<string, string[] | null>)) known.set(id, hours);
      if (live) bump((n) => n + 1);
    }, 1200);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [key, tripId]);
  return Object.fromEntries(ids.filter((i) => known.has(i)).map((i) => [i, known.get(i)!]));
}
