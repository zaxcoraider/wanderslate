"use client";

import Link from "next/link";
import { directionsUrl } from "@/lib/maps";
import { isDone, nextScene, remaining } from "@/lib/trip-progress";
import type { SceneRow } from "@/lib/types";
import { previewSrc, type Preview } from "@/components/landmark-preview";

/**
 * The top of a storyboard on the walk: a film strip of every scene (kept photo, skipped or still to shoot),
 * what's next with one tap to shoot it, and the time left.
 */
// Sprocket holes along the top and bottom edges of the strip.
const hole = "radial-gradient(circle, var(--color-onslab) 2px, transparent 2.5px)";
const FILM = {
  background: `${hole} 4px 1px / 14px 12px repeat-x, ${hole} 4px calc(100% - 1px) / 14px 12px repeat-x, var(--color-slab)`,
};

export function TripStrip({
  tripId,
  scenes,
  photos,
  previews,
  skipped,
}: {
  tripId: string;
  scenes: SceneRow[];
  photos: Record<string, string>;
  previews: Record<string, Preview>;
  skipped: ReadonlySet<string>;
}) {
  const next = nextScene(scenes, skipped);
  const left = remaining(scenes, skipped);
  const kept = scenes.filter((s) => s.kept_photo_id).length;
  const skips = scenes.filter((s) => !s.kept_photo_id && skipped.has(s.id)).length;
  const waiting = scenes.filter((s) => s.status === "shot" && !s.kept_photo_id && !skipped.has(s.id)).length;

  return (
    <section aria-label="Shoot progress" className="space-y-3">
      <p className="text-sm">
        <span className="font-bold">
          {kept} of {scenes.length} scenes in the can
        </span>
        {skips > 0 && <span className="text-slate"> · {skips} skipped</span>}
        {waiting > 0 && <span className="text-slate"> · {waiting} shot, waiting for you to keep a take</span>}
      </p>

      <nav aria-label="Scenes" className="-mx-5 overflow-x-auto px-5 pb-1 lg:mx-0 lg:px-0 [scrollbar-width:thin]" data-noswipe>
        <ol className="flex w-max gap-1.5 rounded bg-slab px-2 py-4" style={FILM}>
          {scenes.map((s) => {
            const n = s.order_index + 1;
            const isNext = next?.id === s.id;
            const done = isDone(s, skipped);
            const state = s.kept_photo_id
              ? "kept"
              : skipped.has(s.id)
                ? "skipped"
                : s.status === "shot"
                  ? "shot, not kept"
                  : isNext
                    ? "next up"
                    : "to shoot";
            return (
              <li key={s.id}>
                <a
                  href={`#scene-${n}`}
                  aria-label={`Scene ${n}, ${s.landmark_name}: ${state}`}
                  aria-current={isNext ? "step" : undefined}
                  className={`relative flex h-24 w-20 flex-col overflow-hidden rounded-sm border-2 bg-paper text-[10px] leading-tight ${
                    isNext ? "border-tape shadow-[0_0_0_3px_var(--color-tape)]" : "border-onslab/70"
                  } ${done && !s.kept_photo_id ? "opacity-60" : ""}`}
                >
                  {photos[s.id] || previewSrc(previews[s.id], s.id) ? (
                    <span className="relative block h-16">
                      {/* eslint-disable-next-line @next/next/no-img-element -- signed owner-only photo or map */}
                      <img src={photos[s.id] ?? previewSrc(previews[s.id], s.id)!} alt="" className="h-16 w-full object-cover" />
                      {!photos[s.id] && <span className="title absolute bottom-0.5 left-1 rounded-sm bg-slab px-1 text-xs text-onslab">{n}</span>}
                      {!photos[s.id] && previews[s.id] && "map" in previews[s.id]! && (
                        <span aria-hidden className="absolute left-1/2 top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-tape" />
                      )}
                    </span>
                  ) : (
                    <span className={`title flex h-16 items-center justify-center text-2xl ${isNext ? "bg-tape/30" : "bg-sheet text-board"}`}>
                      {n}
                    </span>
                  )}
                  <span className="truncate px-1 pt-1 font-bold">{s.landmark_name}</span>
                  <span className="px-1 text-slate">
                    {s.kept_photo_id ? "✓ Kept" : skipped.has(s.id) ? "Skipped" : isNext ? "Next up" : s.status === "shot" ? "Shot" : ""}
                  </span>
                </a>
              </li>
            );
          })}
        </ol>
      </nav>

      {next ? (
        <div className="space-y-2 rounded border-2 border-ink bg-sheet p-4">
          <p className="text-xs uppercase tracking-wide text-slate">Next up · scene {next.order_index + 1}</p>
          <p className="title text-lg wrap-anywhere">{next.landmark_name}</p>
          <p className="text-sm text-slate">
            {left.scenes} {left.scenes === 1 ? "scene" : "scenes"} left · about {left.total} min
            {left.walk > 0 ? ` (${left.walk} walking + ${left.shoot} shooting)` : ` of shooting`}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Link href={`/trips/${tripId}/shoot/${next.id}`} className="btn-primary min-w-fit flex-1 whitespace-nowrap">
              {next.status === "shot" ? "Choose a take" : "Shoot it"}
            </Link>
            {next.landmark_lat != null && next.landmark_lng != null && (
              <a
                href={directionsUrl(next.landmark_lat, next.landmark_lng)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary min-w-fit flex-1 whitespace-nowrap"
              >
                Directions ↗
              </a>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-2 rounded border-2 border-ink bg-sheet p-4">
          <p className="title text-lg">That&apos;s a wrap!</p>
          <p className="text-sm">
            {kept > 0
              ? "Every scene is kept or skipped. Your storybook is ready to make."
              : "Every scene is skipped. Keep at least one take to make a storybook."}
          </p>
          {kept > 0 && (
            <Link href={`/trips/${tripId}/view`} className="btn-primary w-full">
              Open the storybook
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
