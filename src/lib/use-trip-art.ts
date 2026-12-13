"use client";

import { useEffect, useRef, useState } from "react";

export type TripArt = { total: number; ready: number; done: boolean; message: string | null };

/**
 * Paints the trip's storybook art in the background: asks the server for one picture at a time
 * (cover, page frame, then a sticker per stop) until all are ready. Reused art comes back instantly.
 * Calls onPicture after each new picture so a page can show it.
 */
export function useTripArt(diaryId: string, enabled: boolean, onPicture?: () => void): TripArt | null {
  const [art, setArt] = useState<TripArt | null>(null);
  const callback = useRef(onPicture);
  useEffect(() => {
    callback.current = onPicture;
  }, [onPicture]);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    void (async () => {
      for (let round = 0; alive && round < 24; round++) {
        const res = await fetch(`/api/diaries/${diaryId}/art`, { method: "POST" }).catch(() => null);
        const json = (await res?.json().catch(() => null)) as { ok?: boolean; total?: number; ready?: number; done?: boolean; made?: string; message?: string } | null;
        if (!alive || !json?.ok) break;
        setArt({ total: json.total ?? 0, ready: json.ready ?? 0, done: !!json.done, message: json.message ?? null });
        if (json.made) callback.current?.();
        if (json.done) break;
        // Another tab is painting the same picture: wait a little before asking again.
        if (!json.made) await new Promise((r) => setTimeout(r, 4000));
      }
    })();
    return () => {
      alive = false;
    };
  }, [diaryId, enabled]);

  return art;
}
