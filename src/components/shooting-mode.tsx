"use client";

import { useEffect } from "react";
import { forGroup, inferDirection, POSE_LABEL } from "@/lib/direction";
import { withNames, type Preferences } from "@/lib/planner";
import { PoseDiagram } from "./pose-diagram";

type Card = { pose: string | null; angle: string | null; expression: string | null; prop: string | null; dialogue: string | null };

/**
 * Distraction-free shooting: one dark screen with the pose drawing beside three short lines and a big shutter
 * button. Keeps the screen awake while open (where the phone allows it). Closes itself when a photo is picked,
 * so the director's note shows on the normal screen.
 */
export function ShootingMode({
  card,
  title,
  landmark,
  scene,
  total,
  people,
  cast,
  take,
  onShoot,
  onPrev,
  onNext,
  onClose,
}: {
  card: Card;
  title: string;
  landmark: string;
  scene: number;
  total: number;
  people: number;
  cast?: Preferences["cast"];
  take: number;
  onShoot: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    navigator.wakeLock
      ?.request("screen")
      .then((l) => (lock = l))
      .catch(() => {});
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.documentElement.style.overflow = "hidden";
    return () => {
      void lock?.release().catch(() => {});
      window.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = "";
    };
  }, [onClose]);

  const d = forGroup(inferDirection(card), people);
  const lines: [string, string | null][] = [
    ["Pose", withNames(card.pose, cast ?? [])],
    ["Angle", withNames(card.angle, cast ?? [])],
    ["Say", card.dialogue ? `“${card.dialogue}”` : null],
  ];
  return (
    <div role="dialog" aria-modal="true" aria-label={`Shooting mode: ${title}`} className="fixed inset-0 z-[60] flex flex-col bg-slab text-onslab">
      <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <p className="min-w-0 truncate text-xs tracking-[0.2em] text-onslab/70">
          SCENE {scene}/{total} · TAKE {take}
        </p>
        <button type="button" onClick={onClose} className="btn min-h-10 whitespace-nowrap border-2 border-onslab/60 px-3 text-sm text-onslab">
          ✕ Exit
        </button>
      </div>
      <h2 className="title px-4 text-3xl leading-tight">{title}</h2>
      <p className="px-4 text-sm font-bold text-tape">📍 {landmark}</p>
      <div className="flex min-h-0 flex-1 flex-col justify-center gap-4 overflow-y-auto px-4 py-3 sm:grid sm:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] sm:items-center">
        <div className="rounded-md bg-paper p-1.5 text-ink">
          <PoseDiagram direction={d} people={d.pose === "hands" ? 1 : people} label={`${POSE_LABEL[d.pose]}.`} />
        </div>
        <dl className="space-y-3 text-base">
          {lines.map(([label, value]) =>
            value ? (
              <div key={label}>
                <dt className="text-[0.65rem] font-bold tracking-[0.2em] text-tape">{label.toUpperCase()}</dt>
                <dd className="leading-snug">{value}</dd>
              </div>
            ) : null,
          )}
        </dl>
      </div>
      <div className="flex items-center gap-3 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2">
        <button type="button" onClick={onPrev} disabled={!onPrev} aria-label="Previous scene" className="btn min-h-14 w-14 border-2 border-onslab/50 text-2xl text-onslab disabled:opacity-30">
          ‹
        </button>
        <button type="button" onClick={onShoot} className="btn-primary min-h-16 flex-1 text-lg">
          ◉ {take > 1 ? `Take ${take}` : "Take photo"}
        </button>
        <button type="button" onClick={onNext} disabled={!onNext} aria-label="Next scene" className="btn min-h-14 w-14 border-2 border-onslab/50 text-2xl text-onslab disabled:opacity-30">
          ›
        </button>
      </div>
    </div>
  );
}
