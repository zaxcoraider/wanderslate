"use client";

import { useEffect, useRef, useState } from "react";
import { fitMap, placeOnMap } from "@/lib/map-fit";

type LngLat = [number, number];
const cache = new Map<string, LngLat[] | null>();

/**
 * The walk along real streets, drawn inside the walk editor's 400×150 SVG. Asks the server once the order has
 * settled for a moment (each new order counts as one place search) and remembers every order it has seen.
 * Until it answers, or if it can't, nothing is drawn here and the dashed straight lines stay.
 */
export function StreetLine({ tripId, ids, positions, onPath }: { tripId: string; ids: string[]; positions: LngLat[]; onPath?: (has: boolean) => void }) {
  const key = ids.join("|");
  const [path, setPath] = useState<{ key: string; points: LngLat[] | null } | null>(null);
  const report = useRef(onPath);
  useEffect(() => {
    report.current = onPath;
  });

  useEffect(() => {
    if (ids.length < 2 || cache.has(key)) return;
    let live = true;
    const timer = setTimeout(async () => {
      const res = await fetch(`/api/diaries/${tripId}/scout/path`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ids }),
      })
        .then((r) => r.json())
        .catch(() => null);
      const points = res?.ok ? (res.path as LngLat[]) : null;
      // Only remember answers, not failures, so a later try can still work.
      if (points) cache.set(key, points);
      if (live) setPath({ key, points });
    }, 900);
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key stands for ids
  }, [key, tripId]);

  const points = cache.get(key) ?? (path?.key === key ? path.points : null);
  useEffect(() => report.current?.(!!points), [points]);
  if (!points || positions.length < 2) return null;
  const fit = fitMap(positions, 400, 150);
  const xy = points.map((p) => placeOnMap(fit, p, 400, 150));
  return (
    <polyline
      data-testid="street-path"
      points={xy.map((q) => `${(q.left * 4).toFixed(1)},${(q.top * 1.5).toFixed(1)}`).join(" ")}
      fill="none"
      strokeWidth="2.5"
      strokeLinejoin="round"
      strokeLinecap="round"
      className="stroke-ink"
    />
  );
}
