"use client";

import { useEffect, useState } from "react";
import { flushPending, listPending, onPendingChange, removePending, type Pending } from "@/lib/offline-queue";

/**
 * Photos waiting on this phone for signal. Uploads them by itself when the phone is back online (and every
 * half minute while this page is open), then calls onUploaded so the page can show the new takes.
 * sceneId: show only that scene's photos (shooting screen); without it, the whole trip (storyboard).
 */
export function PendingUploads({ tripId, sceneId, onUploaded }: { tripId: string; sceneId?: string; onUploaded?: () => void }) {
  const [items, setItems] = useState<(Pending & { thumb: string })[]>([]);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    let thumbs: string[] = [];
    const load = async () => {
      const list = (await listPending(tripId)).filter((p) => !sceneId || p.sceneId === sceneId);
      if (!alive) return;
      thumbs.forEach((u) => URL.revokeObjectURL(u));
      const withThumbs = list.map((p) => ({ ...p, thumb: URL.createObjectURL(p.small) }));
      thumbs = withThumbs.map((p) => p.thumb);
      setItems(withThumbs);
    };
    const flush = async () => {
      if (!navigator.onLine || !(await listPending(tripId)).length) return;
      const sent = await flushPending(tripId, (m) => alive && setStatus(m));
      if (!alive) return;
      setStatus(sent ? `${sent} waiting ${sent === 1 ? "photo" : "photos"} uploaded.` : null);
      if (sent) onUploaded?.();
    };
    void load().then(flush);
    const offChange = onPendingChange(() => void load());
    const onOnline = () => void flush();
    window.addEventListener("online", onOnline);
    const timer = window.setInterval(onOnline, 30_000);
    return () => {
      alive = false;
      offChange();
      window.removeEventListener("online", onOnline);
      window.clearInterval(timer);
      thumbs.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [tripId, sceneId, onUploaded]);

  if (!items.length && !status) return null;
  return (
    <section aria-label="Photos waiting for signal" className="space-y-2 rounded border-2 border-dashed border-tape bg-white p-3 text-sm">
      {items.length > 0 && (
        <>
          <p>
            <span className="font-bold">
              {items.length} {items.length === 1 ? "photo" : "photos"} waiting for signal
            </span>
            <span className="text-slate"> · saved on this phone only, {items.length === 1 ? "it uploads by itself" : "they upload by themselves"} when signal returns.</span>
          </p>
          <ul className="flex flex-wrap gap-2">
            {items.map((p, n) => (
              <li key={p.id} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element -- local photo on this phone */}
                <img src={p.thumb} alt={`Waiting photo ${n + 1}`} className="size-16 rounded border border-ink/20 object-cover" />
                <button
                  type="button"
                  onClick={() => void removePending(p.id)}
                  aria-label={`Remove waiting photo ${n + 1} from this phone`}
                  className="absolute -right-2 -top-2 flex size-7 items-center justify-center rounded-full border border-ink bg-paper text-xs font-bold shadow"
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {status && (
        <p role="status" className="text-slate">
          {status}
        </p>
      )}
    </section>
  );
}
