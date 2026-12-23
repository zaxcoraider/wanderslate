"use client";

import { useState } from "react";
import { readOfflineTrip, removeOfflineTrip, saveTripOffline, type OfflineTrip } from "@/lib/offline-trip";
import type { DiaryRow, SceneRow } from "@/lib/types";

const time = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit" });

/** "Save for offline" on the storyboard: keeps this trip on the phone so it opens with no signal. */
export function OfflineSave({ diary, scenes, offline, walked = false }: { diary: DiaryRow; scenes: SceneRow[]; offline: boolean; /** Every scene is done: no walk left to save it for. */ walked?: boolean }) {
  const [saved, setSaved] = useState<OfflineTrip | null>(() => (typeof window === "undefined" ? null : readOfflineTrip(diary.id)));
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  async function save() {
    setProblem(null);
    setBusy("Saving…");
    try {
      setSaved(await saveTripOffline(diary, scenes, (done, total) => setBusy(`Saving ${done} of ${total}…`)));
    } catch (err) {
      setProblem(
        err instanceof Error && /quota|space/i.test(err.message)
          ? "Your phone is out of space for offline trips. Remove another saved trip and try again."
          : err instanceof Error
            ? err.message
            : "Couldn't save for offline. Try again.",
      );
    }
    setBusy(null);
  }

  async function remove() {
    await removeOfflineTrip(diary.id);
    setSaved(null);
  }

  if (walked && !saved) return null;
  return (
    <section aria-label="Offline" className="card space-y-2 p-4 text-sm">
      {saved ? (
        <>
          <p>
            <span className="font-bold">✓ Saved on this phone</span> · {saved.scenes.length} scenes · {time(saved.savedAt)}
          </p>
          <p className="text-slate">
            The storyboard, shot cards, poses and pictures open with no signal. Photos you take offline wait on this phone and upload by
            themselves. The director&apos;s notes need signal.
          </p>
        </>
      ) : (
        <p className="text-slate">
          Weak signal on your walk? Save this trip while you have Wi-Fi: shot cards, poses, route and pictures then open with no signal.
        </p>
      )}
      {problem && (
        <p role="alert" className="alert">
          {problem}
        </p>
      )}
      {!offline && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={`${saved ? "btn-secondary" : "btn-primary"} min-w-fit flex-1 whitespace-nowrap`} disabled={!!busy} onClick={save}>
            {busy ?? (saved ? "Update offline copy" : "Save for offline")}
          </button>
          {saved && (
            <button type="button" className="btn-secondary min-w-fit flex-1 whitespace-nowrap" disabled={!!busy} onClick={remove}>
              Remove from this phone
            </button>
          )}
        </div>
      )}
    </section>
  );
}
