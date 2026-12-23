"use client";

import { fetchRetry } from "@/lib/retry";

import Link from "next/link";
import { directionsUrl } from "@/lib/maps";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { dayCount, readPlan, splitDays, type Preferences } from "@/lib/planner";
import { WalkEditor } from "@/components/walk-editor";
import { CastLine } from "@/components/trip-options";
import { DeleteTrip } from "@/components/delete-trip";
import { RequireAuth } from "@/components/require-auth";
import { Premiere } from "@/components/premiere";
import { RouteMap } from "@/components/route-map";
import { ShotCard } from "@/components/shot-card";
import { CardSkeleton } from "@/components/skeleton";
import { forgetTrip, setCurrentTrip } from "@/lib/current-trip";
import { backend, friendlyError } from "@/lib/backend";
import { STYLE_INFO } from "@/lib/schemas";
import { useFilm } from "@/lib/use-film";
import { useTripArt } from "@/lib/use-trip-art";
import { TripStrip } from "@/components/trip-strip";
import { LandmarkPreview, useLandmarkPreviews } from "@/components/landmark-preview";
import { OfflineSave } from "@/components/offline-save";
import { PendingUploads } from "@/components/pending-uploads";
import { isOffline, reachable, readOfflineTrip, refreshOfflineTrip } from "@/lib/offline-trip";
import { aboutDistance, nextScene, readSkipped, walkBetween, writeSkipped } from "@/lib/trip-progress";
import type { DiaryRow, SceneRow } from "@/lib/types";

export default function StoryboardPage() {
  return <RequireAuth>{() => <Storyboard />}</RequireAuth>;
}

function Storyboard() {
  const { id } = useParams<{ id: string }>();
  const [diary, setDiary] = useState<DiaryRow | null>(null);
  const [scenes, setScenes] = useState<SceneRow[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0); // bump to reload
  const [live, setLive] = useState<LiveScript | null>(null);
  useFilm(diary?.style, id);
  // The clapperboard moment, once, when a new script has just been saved.
  const [premiere, setPremiere] = useState<{ title: string; quote: string } | null>(null);
  const endPremiere = useCallback(() => setPremiere(null), []);
  const plan = useMemo(() => readPlan(diary?.preferences), [diary?.preferences]);
  // Multi-day trips: the same balanced split the planner showed (scenes keep the walk's order).
  const dayStarts = useMemo(() => {
    const days = dayCount(plan, scenes.length);
    if (days < 2 || scenes.some((x) => x.landmark_lat == null || x.landmark_lng == null)) return [0];
    return splitDays(scenes.map((x) => ({ position: [x.landmark_lng!, x.landmark_lat!] as [number, number] })), days);
  }, [plan, scenes]);
  const [change, setChange] = useState<{
    id: string;
    busy: boolean;
    message: string;
  } | null>(null);
  const started = useRef(false);
  const art = useTripArt(id, state === "ready" && scenes.length > 0 && live === null);
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const afterUpload = useCallback(() => setVersion((v) => v + 1), []);
  // Set when there's no signal and this page shows the copy saved on the phone (its save time).
  const [offlineSince, setOfflineSince] = useState<string | null>(null);
  const previews = useLandmarkPreviews(id, state === "ready" && scenes.length > 0 && live === null);
  const [skipped, setSkippedState] = useState<Set<string>>(() => new Set());
  function toggleSkip(sceneId: string) {
    const nextSet = new Set(skipped);
    if (!nextSet.delete(sceneId)) nextSet.add(sceneId);
    setSkippedState(nextSet);
    writeSkipped(id, nextSet);
  }

  useEffect(() => {
    let alive = true;
    void (async () => {
      const db = backend();
      /** No signal: show the copy saved on this phone, if there is one. */
      const fromPhone = () => {
        const saved = readOfflineTrip(id);
        if (!saved) return false;
        setDiary(saved.diary);
        setScenes(saved.scenes);
        setPhotos(saved.photos);
        setSkippedState(readSkipped(id));
        setOfflineSince(saved.savedAt);
        setState("ready");
        return true;
      };
      const [d, s] = await Promise.all([
        db
          .from("diaries")
          .select("id, title, place_name, style, scene_count, status, cover_quote, place_lat, created_at, preferences")
          .eq("id", id)
          .maybeSingle(),
        db
          .from("scenes")
          .select(
            "id, order_index, landmark_name, landmark_lat, landmark_lng, scene_title, story_beat, pose, angle, expression, prop, dialogue, status, original_card, kept_photo_id",
          )
          .eq("diary_id", id)
          .order("order_index"),
      ]).catch((err: unknown) => {
        if (!isOffline(err)) throw err;
        return [{ data: null, error: { code: "offline" } }, { data: null, error: { code: "offline" } }] as const;
      });
      if (!alive) return;
      if ((d.error || s.error) && readOfflineTrip(id) && (isOffline() || !(await reachable()))) {
        if (alive && fromPhone()) return;
      }
      if (!alive) return;
      if ((d.error || s.error) && (d.error?.code === "offline" || s.error?.code === "offline")) {
        setError("No signal, and this trip isn't saved on this phone. Try again when you have signal.");
        return setState("error");
      }
      if (d.error || s.error) {
        setError(friendlyError(d.error ?? s.error));
        return setState("error");
      }
      if (!d.data) {
        forgetTrip(id);
        return setState("missing");
      }
      setDiary(d.data as DiaryRow);
      setCurrentTrip({ id, title: (d.data as DiaryRow).title });
      setScenes((s.data ?? []) as SceneRow[]);
      setOfflineSince(null);
      refreshOfflineTrip(id, { diary: d.data as DiaryRow, scenes: (s.data ?? []) as SceneRow[] });
      setSkippedState(readSkipped(id));
      setState("ready");
      if ((s.data ?? []).some((row) => (row as SceneRow).kept_photo_id)) {
        const kept = await fetchRetry(`/api/diaries/${id}/kept`)
          .then((r) => r.json())
          .catch(() => null);
        if (alive && kept?.ok) setPhotos(kept.photos ?? {});
      }
    })();
    return () => {
      alive = false;
    };
  }, [id, version]);

  async function rewrite(scene: SceneRow) {
    if (change?.busy) return;
    const restore = !!scene.original_card;
    setChange({
      id: scene.id,
      busy: true,
      message: restore ? "Restoring…" : "Rewriting this scene…",
    });
    const result = await fetch("/api/scenes/" + scene.id + "/rewrite", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ restore }),
    })
      .then((r) => r.json())
      .catch(() => null);
    if (result?.ok) setVersion((n) => n + 1);
    const message = result?.ok
      ? result.fallback
        ? "AI unavailable. A ready-made direction is in place."
        : restore
          ? "Original restored."
          : "Scene rewritten."
      : (result?.message ?? "Could not change the scene. Try again.");
    setChange({ id: scene.id, busy: false, message });
  }

  /** Streams a script from the server. readyMade = no AI: ready-made beats on real landmarks in walking order. */
  async function writeScript(readyMade = false, order?: string[], preferences?: Preferences) {
    if (!diary || started.current) return;
    started.current = true;
    setError(null);
    setLive({
      status: readyMade ? "Setting the scenes…" : "Calling the writers' room…",
      scenes: [],
      notices: [],
    });
    try {
      const res = await fetch(`/api/diaries/${diary.id}/story`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ readyMade, order, preferences }),
      });
      if (!res.ok || !res.body) {
        const json = await res.json().catch(() => null);
        throw new Error(json?.message ?? "The script didn't start. Try again.");
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      let done = false;
      let film: { title: string; quote: string } | null = null;
      while (!done) {
        const chunk = await reader.read();
        if (chunk.done) break;
        buffer += chunk.value;
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const e = JSON.parse(line) as StreamEvent;
          if (e.type === "error") throw new Error(e.message);
          if (e.type === "meta") film = { title: e.title, quote: e.logline };
          if (e.type === "done") done = true;
          setLive((l) => (l ? applyEvent(l, e) : l));
        }
      }
      if (!done) throw new Error("The connection dropped before the script was saved. Refresh to check, or try again.");
      setPremiere(film);
      setState("loading");
      setLive(null);
      setVersion((v) => v + 1);
    } catch (err) {
      setLive(null);
      setError(err instanceof Error ? err.message : "The script didn't finish. Try again.");
      started.current = false;
      setVersion((v) => v + 1);
    }
  }

  const opening = premiere && diary && (
    <Premiere title={premiere.title} quote={premiere.quote} style={diary.style} place={diary.place_name} onDone={endPremiere} />
  );
  if (state === "loading")
    return (
      <>
        {opening}
        <CardSkeleton label="Loading the storyboard…" />
      </>
    );
  if (state === "missing")
    return (
      <div className="w-full max-w-3xl space-y-4 pt-4">
        <p>We couldn&apos;t find that trip. It may have been deleted, or it belongs to another account.</p>
        <Link href="/trips" className="btn-secondary">
          Back to my trips
        </Link>
      </div>
    );
  if (state === "error" || !diary)
    return (
      <p role="alert" className="w-full max-w-3xl pt-4 text-take">
        {error}
      </p>
    );

  return (
    <div className={`w-full max-w-3xl space-y-6 ${live === null && scenes.length > 0 ? "lg:max-w-none" : ""}`}>
      {opening}
      <div>
        <Link href="/trips" className="mb-3 inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline">
          ← My trips
        </Link>
        <p className="text-xs text-slate">
          {STYLE_INFO[diary.style].name} · {diary.place_name}
        </p>
        <h1 className="title text-2xl wrap-anywhere">{live?.title ?? diary.title}</h1>
        {plan && scenes.length > 0 && (
          <p className="mt-2 text-sm text-slate wrap-anywhere">
            {plan.mode} · {plan.cast.map((c, i) => (c.name || "Traveller " + (i + 1)) + " (" + c.role + ")").join(" · ")}
          </p>
        )}
        {(live?.logline ?? diary.cover_quote) && <p className="mt-2 max-w-prose font-script italic">{live?.logline ?? diary.cover_quote}</p>}
      </div>

      {live ? (
        <LiveBoard live={live} total={diary.scene_count} cast={plan?.cast} />
      ) : scenes.length === 0 && plan ? (
        <WalkEditor key={id} trip={diary} initial={plan} write={writeScript} problem={error} />
      ) : scenes.length === 0 ? (
        <section className="space-y-4 rounded border-2 border-dashed border-board p-6">
          <h2 className="title text-lg">The script isn&apos;t written yet</h2>
          <p className="text-sm">
            {diary.place_lat != null
              ? `The AI will scout real landmarks in ${diary.place_name}, plan a walking route, and write a ${STYLE_INFO[diary.style].name.toLowerCase()} story with a shot card for each stop. It takes about 20 seconds.`
              : `This trip has no map location, so the AI can't scout landmarks. You'll get a ready-made ${STYLE_INFO[diary.style].name.toLowerCase()} script that works anywhere.`}
          </p>
          {error && (
            <p role="alert" className="alert">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn-primary" onClick={() => writeScript()} disabled={live !== null}>
              Write the script
            </button>
            <button type="button" className="btn-secondary" onClick={() => writeScript(true)} disabled={live !== null}>
              Use a ready-made script
            </button>
          </div>
        </section>
      ) : (
        /* Wide screens: what's next, the film strip and the map stay in view on the right while the scenes scroll. Phones: the same, on top. */
        <div className="space-y-6 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-8 lg:space-y-0">
          <div className="space-y-6 lg:sticky lg:top-20 lg:col-start-2 lg:row-start-1 lg:space-y-4">
          {offlineSince && (
            <p role="status" className="notice">
              <span className="font-bold">No signal: showing the copy saved on this phone</span> (
              {new Date(offlineSince).toLocaleString(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit" })}). Shot cards and
              pictures work. Photos you take wait here and upload when signal returns.
            </p>
          )}
          <TripStrip tripId={diary.id} scenes={scenes} photos={photos} previews={previews} skipped={skipped} />
          <PendingUploads tripId={diary.id} onUploaded={afterUpload} />
          <RouteMap
            diaryId={diary.id}
            points={scenes.filter((s) => s.landmark_lat != null && s.landmark_lng != null).map((s) => [s.landmark_lng!, s.landmark_lat!])}
          />
          <OfflineSave diary={diary} scenes={scenes} offline={!!offlineSince} walked={nextScene(scenes, skipped) === null} />
          <ArtProgress art={art} />
          </div>
          <div className="space-y-6 lg:col-start-1 lg:row-start-1">
          <ol className="space-y-5 lg:space-y-8">
            {scenes.map((s, i) => {
              const day = dayStarts.indexOf(i);
              const walk = day > 0 ? null : walkBetween(scenes[i - 1], s);
              const isNext = nextScene(scenes, skipped)?.id === s.id;
              const isSkipped = skipped.has(s.id) && !s.kept_photo_id;
              return (
                <li key={s.id} id={`scene-${s.order_index + 1}`} className="drop-in scroll-mt-20" style={{ animationDelay: `${i * 90}ms` }}>
                  {day >= 0 && dayStarts.length > 1 && (
                    <h2 className="title mb-3 rounded bg-slab px-3 py-1.5 text-lg text-onslab">
                      Day {day + 1}
                      <span className="ml-2 text-xs font-normal text-onslab/80">
                        Scenes {i + 1}–{dayStarts[day + 1] ?? scenes.length}
                      </span>
                    </h2>
                  )}
                  {walk && (
                    <p className="-mt-2 mb-3 ml-4 border-l-2 border-dashed border-board py-1 pl-4 text-xs text-slate">
                      ↓ {aboutDistance(walk.metres)} · {walk.minutes} min walk
                    </p>
                  )}
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <CastLine plan={plan} index={s.order_index} />
                    {isNext && <span className="shrink-0 rounded-sm bg-tape px-2 py-0.5 text-xs font-bold">Next up</span>}
                    {isSkipped && <span className="rounded-sm border border-board px-2 py-0.5 text-xs text-slate">Skipped</span>}
                  </div>
                  <div className={`${isNext ? "rounded shadow-[0_0_0_4px_var(--color-tape)]" : ""} ${isSkipped ? "opacity-60" : ""}`}>
                    <LandmarkPreview preview={previews[s.id]} sceneId={s.id} name={s.landmark_name} />
                    <ShotCard
                      cast={plan?.cast}
                      card={{
                        scene: s.order_index + 1,
                        location: s.landmark_name,
                        title: s.scene_title,
                        beat: s.story_beat,
                        pose: s.pose,
                        angle: s.angle,
                        expression: s.expression,
                        prop: s.prop,
                        dialogue: s.dialogue,
                      }}
                    />
                  </div>
                  {s.status === "todo" && diary.status !== "assembled" && (
                    <div className="flex flex-wrap items-center gap-x-5">
                      <button
                        type="button"
                        disabled={change?.busy}
                        onClick={() => rewrite(s)}
                        className="btn px-0 text-sm underline underline-offset-4"
                      >
                        {s.original_card ? "Restore scene" : "Rewrite this scene"}
                      </button>
                      <button type="button" onClick={() => toggleSkip(s.id)} className="btn px-0 text-sm underline underline-offset-4">
                        {isSkipped ? "Unskip" : "Skip this scene"}
                      </button>
                      {change?.id === s.id && (
                        <span role="status" className="text-xs text-slate">
                          {change.message}
                        </span>
                      )}
                    </div>
                  )}
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <span className={`flex items-center gap-2 text-xs ${s.status === "approved" ? "font-bold text-ink" : "text-slate"}`}>
                      {photos[s.id] && (
                        // eslint-disable-next-line @next/next/no-img-element -- short-lived signed owner-only photo
                        <img
                          src={photos[s.id]}
                          alt={`Your kept take for scene ${s.order_index + 1}`}
                          className="size-12 rounded border border-ink object-cover"
                        />
                      )}
                      {isSkipped
                        ? "Skipped · the storybook shows a drawn page here"
                        : s.status === "todo"
                          ? "Not shot yet"
                          : s.status === "shot"
                            ? s.kept_photo_id
                              ? "Kept · new take private"
                              : "Shot, not kept yet"
                            : "✓ In the can"}
                    </span>
                    <span className="flex items-center gap-2">
                      {s.landmark_lat != null && s.landmark_lng != null && (
                        <a
                          href={directionsUrl(s.landmark_lat, s.landmark_lng)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-secondary min-h-10 px-3 text-sm"
                          aria-label={`Walking directions to ${s.landmark_name} (opens maps)`}
                        >
                          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                            <path
                              d="M8 1.5c-2.5 0-4.5 2-4.5 4.4C3.5 9.3 8 14.5 8 14.5s4.5-5.2 4.5-8.6c0-2.4-2-4.4-4.5-4.4Z"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.6"
                            />
                            <circle cx="8" cy="6" r="1.6" fill="currentColor" />
                          </svg>
                          Directions
                        </a>
                      )}
                      <Link href={`/trips/${diary.id}/shoot/${s.id}`} className={`${s.status === "todo" ? "btn-primary" : "btn-secondary"} text-sm`}>
                        {s.status === "todo" ? "Shoot this scene" : s.status === "shot" ? "Review the take" : "Retake"}
                      </Link>
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
          <Link href={`/trips/${diary.id}/view`} className="btn-primary w-full">
            Open the storybook
          </Link>
          </div>
        </div>
      )}
      {live === null && <DeleteTrip id={diary.id} title={diary.title} />}
    </div>
  );
}

type LiveScene = {
  order_index: number;
  landmark_name: string;
  scene_title: string;
  story_beat: string;
  pose: string;
  angle: string;
  expression: string | null;
  prop: string;
  dialogue: string;
};
type LiveScript = {
  status: string;
  title?: string;
  logline?: string;
  scenes: LiveScene[];
  notices: string[];
  walkMin?: number;
};
type StreamEvent =
  | { type: "status"; message: string }
  | {
      type: "meta";
      title: string;
      logline: string;
      source: string;
      walk?: { distanceM?: number; durationS?: number };
    }
  | { type: "scene"; scene: LiveScene }
  | { type: "notice"; message: string }
  | { type: "done" }
  | { type: "error"; message: string };

function applyEvent(l: LiveScript, e: StreamEvent): LiveScript {
  switch (e.type) {
    case "status":
      return { ...l, status: e.message };
    case "meta":
      return {
        ...l,
        title: e.title,
        logline: e.logline,
        walkMin: e.walk?.durationS ? Math.round(e.walk.durationS / 60) : undefined,
      };
    case "scene":
      return {
        ...l,
        status: "Writing your script…",
        scenes: [...l.scenes, e.scene],
      };
    case "notice":
      return { ...l, notices: [...l.notices, e.message] };
    case "done":
      return { ...l, status: "Saving…" };
    default:
      return l;
  }
}

function LiveBoard({ live, total, cast }: { live: LiveScript; total: number; cast?: Preferences["cast"] }) {
  return (
    <section aria-live="polite" aria-busy="true" className="space-y-5">
      <p className="flex items-center gap-3 text-sm">
        <span className="inline-block size-3 animate-pulse rounded-full bg-tape motion-reduce:animate-none" aria-hidden />
        {live.status} {live.scenes.length > 0 && `(${live.scenes.length} of ${total})`}
        {live.walkMin ? ` · about ${live.walkMin} min on foot` : ""}
      </p>
      {live.notices.map((n) => (
        <p key={n} className="border-l-4 border-board pl-3 text-sm">
          {n}
        </p>
      ))}
      <ol className="space-y-5">
        {live.scenes.map((s) => (
          <li key={s.order_index} className="drop-in">
            <ShotCard
              cast={cast}
              card={{
                scene: s.order_index + 1,
                location: s.landmark_name,
                title: s.scene_title,
                beat: s.story_beat,
                pose: s.pose,
                angle: s.angle,
                expression: s.expression,
                prop: s.prop,
                dialogue: s.dialogue,
              }}
            />
          </li>
        ))}
        {Array.from({ length: Math.max(0, total - live.scenes.length) }, (_, i) => (
          <li key={`empty-${i}`} className="h-40 rounded border-2 border-dashed border-board/60" aria-hidden />
        ))}
      </ol>
    </section>
  );
}

function ArtProgress({ art }: { art: ReturnType<typeof useTripArt> }) {
  if (!art || art.total === 0) return null;
  const text = art.message
    ? art.message
    : art.ready >= art.total
      ? "Your storybook is painted: a cover, page borders and a small painting for every stop."
      : art.done
        ? `${art.ready} of ${art.total} paintings are ready. The rest didn't come out right, so those places show without one.`
        : `Painting your storybook… ${art.ready} of ${art.total} ready. Keep shooting, it carries on in the background.`;
  return (
    <p aria-live="polite" className="notice">
      {text}
    </p>
  );
}
