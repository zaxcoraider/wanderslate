"use client";

import Link from "next/link";
import { TripListSkeleton } from "@/components/skeleton";
import { useEffect, useState } from "react";
import { RequireAuth } from "@/components/require-auth";
import { backend, friendlyError } from "@/lib/backend";
import { offlineIndex, reachable, type OfflineIndexEntry } from "@/lib/offline-trip";
import { STYLE_INFO } from "@/lib/schemas";
import type { DiaryRow } from "@/lib/types";

export default function DiariesPage() {
  return <RequireAuth>{() => <DiaryList />}</RequireAuth>;
}

function DiaryList() {
  const [diaries, setDiaries] = useState<DiaryRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // No signal: the trips saved on this phone with "Save for offline".
  const [saved, setSaved] = useState<OfflineIndexEntry[] | null>(null);

  useEffect(() => {
    void (async () => {
      const { data, error } = await backend()
        .from("diaries")
        .select("id, title, place_name, style, scene_count, status, created_at")
        .order("created_at", { ascending: false })
        .then(
          (r) => r,
          () => ({ data: null, error: { code: "offline" } }),
        );
      if (error && offlineIndex().length && (!navigator.onLine || !(await reachable()))) setSaved(offlineIndex());
      else if (error) setError(friendlyError(error));
      else setDiaries((data ?? []) as DiaryRow[]);
    })();
  }, []);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <div className="flex items-end justify-between gap-4">
        <h1 className="title text-2xl">My trips</h1>
        <Link href="/trips/new" className="btn-primary">
          Start a trip
        </Link>
      </div>

      {error && (
        <p role="alert" className="text-take">
          {error}
        </p>
      )}
      {saved && (
        <section aria-label="Saved on this phone" className="space-y-3">
          <p role="status" className="border-l-4 border-tape pl-3 text-sm">
            <span className="font-bold">No signal.</span> These trips are saved on this phone and open without signal.
          </p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {saved.map((t) => (
              <li key={t.id}>
                <Link href={`/trips/${t.id}`} className="block rounded border-2 border-ink bg-white p-4 hover:bg-tape/10">
                  <span className="title block text-lg wrap-anywhere">{t.title}</span>
                  <span className="text-xs text-slate">
                    {t.scenes} scenes · saved{" "}
                    {new Date(t.savedAt).toLocaleString(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit" })}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!error && !saved && diaries === null && <TripListSkeleton />}
      {diaries?.length === 0 && (
        <div className="space-y-4 rounded border-2 border-dashed border-board p-8 text-center">
          <p className="title text-lg">Nothing in the can yet.</p>
          <p>Start one for your next trip, or for a walk in your own city. A short walk with 4 scenes takes about an hour.</p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link href="/trips/new" className="btn-primary">
              Start your first trip
            </Link>
            <Link href="/demo" className="underline underline-offset-4">
              See a finished storybook
            </Link>
          </div>
        </div>
      )}
      {diaries && diaries.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2">
          {diaries.map((d) => (
            <li key={d.id}>
              <Link href={`/trips/${d.id}`} className="block rounded border border-board bg-white p-4 no-underline hover:shadow-md">
                <p className="text-xs text-slate">
                  {STYLE_INFO[d.style].name} · {d.scene_count} scenes · {statusLabel(d.status)}
                </p>
                <p className="title text-lg">{d.title}</p>
                <p className="text-sm">{d.place_name}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="border-t border-ink/10 pt-4 text-xs text-slate">
        Your trips are saved in this browser, no account needed. If you clear your browsing data or switch phones, you&apos;ll lose access to them, so
        make a share link from a finished storybook to keep a copy.
      </p>
    </div>
  );
}

function statusLabel(s: DiaryRow["status"]) {
  return s === "draft" ? "Script to write" : s === "shooting" ? "Shooting" : "Assembled";
}
