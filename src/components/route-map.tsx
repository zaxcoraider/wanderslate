"use client";

import { useState } from "react";
import { fitMap, MAP_H, MAP_W, spreadPins } from "@/lib/map-fit";

/** The storyboard's route strip: a server-drawn map with large numbered pins drawn on top. */
export function RouteMap({
  diaryId,
  points,
}: {
  diaryId: string;
  points: [number, number][];
}) {
  const [failed, setFailed] = useState(false);
  if (failed || points.length === 0) return null;
  const { pins: spots, zoom, center } = fitMap(points);
  // Stops next door to each other would hide each other's number.
  const pins = spreadPins(spots, MAP_W, MAP_H, 54);
  // The URL changes with the drawing, so a browser never pairs these pins with an older cached image.
  const v = `3-${zoom}-${center[0].toFixed(5)}-${center[1].toFixed(5)}`;
  return (
    <figure className="card overflow-hidden">
      <div className="relative" style={{ aspectRatio: `${MAP_W} / ${MAP_H}` }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- server-drawn map PNG from our own API */}
        <img
          src={`/api/diaries/${diaryId}/map?v=${v}`}
          alt={`Map of the ${points.length} stops in walking order`}
          className="absolute inset-0 size-full"
          onError={() => setFailed(true)}
        />
        {pins.map((p, i) => (
          <span
            key={i}
            aria-hidden
            className="title absolute flex size-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-ink bg-tape text-sm text-ink shadow"
            style={{ left: `${p.left}%`, top: `${p.top}%` }}
          >
            {i + 1}
          </span>
        ))}
      </div>
      <figcaption className="px-3 py-2 text-xs text-slate">
        Numbers show the walking order.
      </figcaption>
    </figure>
  );
}
