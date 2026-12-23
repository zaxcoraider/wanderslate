"use client";

import { useEffect, useRef, useState } from "react";

export type TripArt = { total: number; ready: number; done: boolean; message: string | null };

/**
 * Paints the trip's storybook art in the background: asks the server for one picture at a time
 * (cover, page frame, then a sticker per stop) until all are ready. Reused art comes back instantly.
 * Calls onPicture after each new picture so a page can show it.
 * A slow picture can outlast the request (the host answers 504 after about 30 s) while the server still finishes it,
 * so a failed answer means "ask again soon", not "stop".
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
      // Say how far it is straight away: the first new picture can take half a minute.
      const now = await fetch(`/api/diaries/${diaryId}/art`).then((r) => r.json()).catch(() => null);
      if (!alive) return;
      if (now?.ok) setArt({ total: now.total ?? 0, ready: now.ready ?? 0, done: !!now.done, message: now.message ?? null });
      let failed = 0;
      let ready = -1;
      for (let round = 0; alive && round < 40; round++) {
        const res = await fetch(`/api/diaries/${diaryId}/art`, { method: "POST" }).catch(() => null);
        const json = (await res?.json().catch(() => null)) as { ok?: boolean; total?: number; ready?: number; done?: boolean; made?: string; message?: string } | null;
        if (!alive) break;
        if (!json?.ok) {
          // Signed out, not found and the like won't get better by asking again.
          if ((res && res.status < 500) || ++failed > 8) break;
          await new Promise((r) => setTimeout(r, 4000));
          continue;
        }
        failed = 0;
        setArt({ total: json.total ?? 0, ready: json.ready ?? 0, done: !!json.done, message: json.message ?? null });
        // Also when a picture finished behind a request that was cut off.
        if (json.made || (ready >= 0 && (json.ready ?? 0) > ready)) callback.current?.();
        ready = json.ready ?? 0;
        if (json.done) break;
        // Another tab is painting the same picture: wait a little before asking again.
        if (!json.made) await new Promise((r) => setTimeout(r, 4000));
      }
      // Finished or given up: nothing is being painted any more.
      if (alive) setArt((a) => (a && !a.done ? { ...a, done: true } : a));
    })();
    return () => {
      alive = false;
    };
  }, [diaryId, enabled]);

  return art;
}
