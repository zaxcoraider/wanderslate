"use client";

import Link from "next/link";
import { directionsUrl } from "@/lib/maps";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type TouchEvent } from "react";
import { aboutDistance, isDone, readSkipped, walkBetween } from "@/lib/trip-progress";
import { RequireAuth } from "@/components/require-auth";
import { CastLine } from "@/components/trip-options";
import { readPlan, type Preferences } from "@/lib/planner";
import { ShotCard } from "@/components/shot-card";
import { ShootingMode } from "@/components/shooting-mode";
import { FrameGuide } from "@/components/frame-guide";
import { LandmarkPreview, useLandmarkPreviews } from "@/components/landmark-preview";
import { CardSkeleton } from "@/components/skeleton";
import { backend, friendlyError } from "@/lib/backend";
import { PhotoError, preparePhoto } from "@/lib/prepare-photo";
import { postJson, sendPrepared, uploadPhoto, type Prepared } from "@/lib/upload-photo";
import { addPending } from "@/lib/offline-queue";
import { PendingUploads } from "@/components/pending-uploads";
import type { StoryStyle } from "@/lib/schemas";
import { useFilm } from "@/lib/use-film";
import { isOffline, reachable, readOfflineTrip } from "@/lib/offline-trip";
import { EXTRAS_PER_SCENE } from "@/lib/schemas";
import type { SceneRow } from "@/lib/types";

export default function ShootPage() {
  return <RequireAuth>{() => <Shoot />}</RequireAuth>;
}

type Phase = { kind: "idle" } | { kind: "working"; label: string } | { kind: "error"; message: string };

/** The director's answer for the current take. verdict null = no verdict (paused, limit, fallback). */
type Note = {
  verdict: "approve" | "retake" | null;
  note: string;
  score?: number | null;
  tips?: string[];
};
type Take = { photoId: string; url: string; number: number };
type Extra = { id: string; url: string };
/** The other scenes of the trip, for scene-to-scene navigation and "next stop". */
type Sibling = Pick<SceneRow, "id" | "order_index" | "landmark_name" | "landmark_lat" | "landmark_lng" | "status" | "kept_photo_id">;

function Shoot() {
  const { id, sceneId } = useParams<{ id: string; sceneId: string }>();
  const [scene, setScene] = useState<SceneRow | null | undefined>(undefined);
  const [history, setHistory] = useState<Take[]>([]);
  const [plan, setPlan] = useState<Preferences | null>(null);
  const [style, setStyle] = useState<StoryStyle | null>(null);
  useFilm(style, id);
  const [take, setTake] = useState<Take | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const extrasInput = useRef<HTMLInputElement>(null);
  const [extras, setExtras] = useState<Extra[]>([]);
  const [reload, setReload] = useState(0);
  const [swap, setSwap] = useState<string | null>(null);
  const router = useRouter();
  const previews = useLandmarkPreviews(id, true);
  const [siblings, setSiblings] = useState<Sibling[]>([]);
  const [skipped, setSkipped] = useState<Set<string>>(() => new Set());
  const [viewer, setViewer] = useState<{ url: string; alt: string } | null>(null);
  const [shooting, setShooting] = useState(false);
  const closeShooting = useCallback(() => setShooting(false), []);
  /** Two takes shown side by side (photo IDs), or null for the grid. */
  const [pair, setPair] = useState<[string, string] | null>(null);
  const [retry, setRetry] = useState<File | null>(null);
  const [queued, setQueued] = useState<string | null>(null);
  const [offlineCopy, setOfflineCopy] = useState(false);
  const afterUpload = useCallback(() => {
    setQueued(null);
    setReload((n) => n + 1);
  }, []);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const [pick, setPick] = useState<{ best: { number: number; photoId: string } | null; why: string } | "busy" | null>(null);
  // Scenery-only (chosen in "How to frame it"): remembered per scene on this phone, sent with the note request.
  const sceneryKey = "wanderslate:scenery:" + sceneId;
  const [scenery, setSceneryState] = useState(false);
  function setScenery(on: boolean) {
    setSceneryState(on);
    try {
      if (on) localStorage.setItem(sceneryKey, "1");
      else localStorage.removeItem(sceneryKey);
    } catch {}
  }

  useEffect(() => {
    void (async () => {
      /** No signal: the copy of this trip saved on the phone. */
      const fromPhone = () => {
        const saved = readOfflineTrip(id);
        const here = saved?.scenes.find((x) => x.id === sceneId);
        if (!saved || !here) return false;
        setPlan(readPlan(saved.diary.preferences));
        setStyle(saved.diary.style);
        setSiblings(saved.scenes as Sibling[]);
        setSkipped(readSkipped(id));
        try {
          setSceneryState(localStorage.getItem(sceneryKey) === "1");
        } catch {}
        setScene(here);
        const t = saved.takes[sceneId];
        setExtras(t?.extras ?? []);
        if (t?.photo) {
          setHistory(t.history ?? []);
          setTake({ photoId: t.photo.id, url: t.photo.url, number: t.takes });
          if (t.note) setNote(t.note);
        }
        setOfflineCopy(true);
        return true;
      };
      if (!navigator.onLine && fromPhone()) return;
      const loaded = await Promise.all([
        backend().from("diaries").select("preferences, style").eq("id", id).maybeSingle(),
        backend()
          .from("scenes")
          .select(
            "id, order_index, landmark_name, landmark_lat, landmark_lng, scene_title, story_beat, pose, angle, expression, prop, dialogue, status, kept_photo_id",
          )
          .eq("id", sceneId)
          .eq("diary_id", id)
          .maybeSingle(),
        backend()
          .from("scenes")
          .select("id, order_index, landmark_name, landmark_lat, landmark_lng, status, kept_photo_id")
          .eq("diary_id", id)
          .order("order_index"),
      ]).catch(() => null);
      if (!loaded || loaded[1].error) {
        if (readOfflineTrip(id) && (isOffline() || !(await reachable())) && fromPhone()) return;
        if (!loaded) return setPhase({ kind: "error", message: "No signal, and this trip isn't saved on this phone. Try again when you have signal." });
      }
      const [trip, { data, error }, all] = loaded;
      setOfflineCopy(false);
      setPlan(readPlan(trip.data?.preferences));
      setStyle((trip.data?.style as StoryStyle | undefined) ?? null);
      setSiblings((all.data ?? []) as Sibling[]);
      setSkipped(readSkipped(id));
      try {
        setSceneryState(localStorage.getItem(sceneryKey) === "1");
      } catch {}
      if (error) return setPhase({ kind: "error", message: friendlyError(error) });
      const res = await fetch(`/api/photos?scene_id=${sceneId}`)
        .then((r) => r.json())
        .catch(() => null);
      setScene((data as SceneRow | null) ?? null);
      if (!res?.ok)
        return setPhase({
          kind: "error",
          message: "Could not load your photos. Reload the scene before taking another photo.",
        });
      setExtras(res.extras ?? []);
      if (res.photo) {
        setHistory(res.history ?? []);
        setTake({
          photoId: res.photo.id,
          url: res.photo.url,
          number: res.takes,
        });
        if (res.note) setNote(res.note);
      }
    })();
  }, [id, sceneId, sceneryKey, reload]);

  /** A different shot at the same landmark, for when this one can't be done here (closed, crowded, not allowed). */
  async function differentShot() {
    setSwap("The director is rethinking this shot…");
    let res: { fallback?: boolean };
    try {
      res = await postJson(`/api/scenes/${sceneId}/rewrite`, {
        restore: false,
      });
    } catch (err) {
      const why = err instanceof Error ? err.message : "";
      return setSwap(
        /restore/i.test(why)
          ? "This shot was already swapped once. Restore the original from the storyboard to try again."
          : why || "Couldn't change the shot. Check your connection and try again.",
      );
    }
    setSwap(
      res.fallback ? "Here's a ready-made alternative for this spot." : "Here's a new shot for this spot. The original is saved on the storyboard.",
    );
    setReload((n) => n + 1);
  }

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    setShooting(false); // back to the normal screen, where the director's note appears
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) await sendTake(file);
  }

  /** Uploads one take and asks for a note. On a failed upload the photo stays here so "Try again" can resend it. */
  async function sendTake(file: File) {
    setRetry(null);
    let prepared: Prepared;
    try {
      setPhase({ kind: "working", label: "Preparing your photo…" });
      prepared = await preparePhoto(file);
    } catch (err) {
      return setPhase({ kind: "error", message: err instanceof PhotoError ? err.message : "That photo couldn't be read. Try another." });
    }
    /** No signal: the photo waits on this phone and uploads by itself later. */
    const keepForLater = async () => {
      try {
        await addPending(id, sceneId, prepared);
        setPhase({ kind: "idle" });
        setQueued("No signal. Your photo is saved on this phone and uploads by itself when signal returns. Keep shooting!");
      } catch {
        setRetry(file);
        setPhase({ kind: "error", message: "No signal, and this phone couldn't keep the photo. Try again when you have signal." });
      }
    };
    if (!navigator.onLine) return keepForLater();
    setQueued(null);
    try {
      const saved = await sendPrepared(sceneId, prepared, "take", (label) => setPhase({ kind: "working", label }));
      const added = {
        photoId: saved.photo_id,
        url: saved.view_url,
        number: (take?.number ?? 0) + 1,
      };
      setTake(added);
      setHistory((rows) => [added, ...rows].slice(0, 12));
      setNote(null);
      setPick(null);
      setScene((sc) =>
        sc
          ? {
              ...sc,
              status: "shot",
              kept_photo_id: saved.kept ? saved.photo_id : sc.kept_photo_id,
            }
          : sc,
      );
      setSiblings((rows) =>
        rows.map((r) =>
          r.id === sceneId
            ? {
                ...r,
                status: "shot",
                kept_photo_id: saved.kept ? saved.photo_id : r.kept_photo_id,
              }
            : r,
        ),
      );

      setPhase({
        kind: "working",
        label: "The director is looking at your take…",
      });
      const res = await postJson(`/api/photos/${saved.photo_id}/note`, {
        scenery,
      }).catch(() => null);
      setNote(
        res
          ? {
              verdict: res.verdict,
              note: res.note,
              score: res.score,
              tips: res.tips,
            }
          : {
              verdict: null,
              note: "The director stepped out for a moment. Compare your shot with the card, and keep it if you like it.",
            },
      );
      setPhase({ kind: "idle" });
    } catch (err) {
      if (isOffline(err) || (err instanceof PhotoError && err.retryable && !(await reachable()))) return keepForLater();
      if (!(err instanceof PhotoError) || err.retryable) setRetry(file);
      setPhase({
        kind: "error",
        message: err instanceof PhotoError ? err.message : "Something went wrong. Check your connection and try again.",
      });
    }
  }

  /** Extra shots: several photos at once, uploaded one by one, up to the limit. No director's note. */
  async function onExtras(e: ChangeEvent<HTMLInputElement>) {
    const room = EXTRAS_PER_SCENE - extras.length;
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0 || room <= 0) return;
    const picked = files.slice(0, room);
    let added = 0;
    try {
      for (const [n, file] of picked.entries()) {
        const of = picked.length > 1 ? ` ${n + 1} of ${picked.length}` : "";
        const saved = await uploadPhoto(sceneId, file, "extra", (label) => setPhase({ kind: "working", label: label.replace("…", `${of}…`) }));
        setExtras((xs) => [...xs, { id: saved.photo_id, url: saved.view_url }]);
        added++;
      }
      setPhase(
        files.length > room
          ? {
              kind: "error",
              message: `Added ${added}. A scene holds ${EXTRAS_PER_SCENE} extra shots, so we skipped the rest.`,
            }
          : { kind: "idle" },
      );
    } catch (err) {
      const why = err instanceof PhotoError ? err.message : "Something went wrong. Check your connection and try again.";
      setPhase({
        kind: "error",
        message: added > 0 ? `Added ${added}, then: ${why}` : why,
      });
    }
  }

  async function removeExtra(x: Extra) {
    setPhase({ kind: "working", label: "Removing the photo…" });
    const res = await fetch(`/api/photos/${x.id}`, { method: "DELETE" }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as {
      ok: boolean;
      message?: string;
    } | null;
    if (!res?.ok || !body?.ok)
      return setPhase({
        kind: "error",
        message: body?.message ?? "We couldn't remove that photo. Check your connection and try again.",
      });
    setExtras((xs) => xs.filter((y) => y.id !== x.id));
    setPhase({ kind: "idle" });
  }

  /** The director compares the latest takes and recommends one. The traveller still chooses. */
  async function compare() {
    setPick("busy");
    const res = await postJson(`/api/scenes/${sceneId}/compare`, {}).catch(() => null);
    setPick(
      res
        ? { best: res.best ?? null, why: res.why }
        : {
            best: null,
            why: "The director couldn't compare these right now. Try again in a minute.",
          },
    );
  }

  async function askDirector() {
    if (!take) return;
    setPhase({
      kind: "working",
      label: "The director is looking at your take…",
    });
    const res = await postJson(`/api/photos/${take.photoId}/note`, {
      scenery,
    }).catch(() => null);
    setNote(
      res
        ? {
            verdict: res.verdict,
            note: res.note,
            score: res.score,
            tips: res.tips,
          }
        : {
            verdict: null,
            note: "The director stepped out for a moment. Try again in a minute.",
          },
    );
    setPhase({ kind: "idle" });
  }

  async function keepTake(choice: Take | null = take) {
    if (!choice) return;
    try {
      setPhase({ kind: "working", label: "Saving your take…" });
      await postJson(`/api/scenes/${sceneId}/approve`, {
        photo_id: choice.photoId,
      });
      setScene((sc) => (sc ? { ...sc, kept_photo_id: choice.photoId, status: "approved" } : sc));
      setSiblings((rows) => rows.map((r) => (r.id === sceneId ? { ...r, kept_photo_id: choice.photoId, status: "approved" } : r)));
      setPhase({ kind: "idle" });
    } catch (err) {
      setPhase({
        kind: "error",
        message: err instanceof PhotoError ? err.message : "We couldn't save that. Check your connection and try again.",
      });
    }
  }

  if (scene === undefined && phase.kind !== "error") return <CardSkeleton label="Loading the shot card…" />;
  if (!scene)
    return (
      <div className="w-full max-w-3xl space-y-4 pt-4">
        <p>{phase.kind === "error" ? phase.message : "We couldn't find that scene."}</p>
        <Link href={`/trips/${id}`} className="btn-secondary">
          Back to the storyboard
        </Link>
      </div>
    );

  const busy = phase.kind === "working";
  const here = siblings.findIndex((r) => r.id === sceneId);
  const prev = here > 0 ? siblings[here - 1] : undefined;
  const next = here >= 0 ? siblings[here + 1] : undefined;
  // The next stop still to shoot after this one (skips kept and skipped scenes), for the "Next stop" box.
  const upNext = here >= 0 ? siblings.slice(here + 1).find((r) => !isDone(r, skipped)) : undefined;
  const walk = walkBetween(siblings[here], upNext);
  const go = (to: Sibling | undefined) => to && !busy && router.push(`/trips/${id}/shoot/${to.id}`);
  // Swipe left/right between scenes. Ignores vertical scrolls and anything marked data-noswipe.
  const onTouchStart = (e: TouchEvent) => {
    const t = e.touches[0];
    swipe.current = t && !(e.target as HTMLElement).closest("[data-noswipe], input, textarea, select") ? { x: t.clientX, y: t.clientY } : null;
  };
  const onTouchEnd = (e: TouchEvent) => {
    const start = swipe.current;
    const t = e.changedTouches[0];
    swipe.current = null;
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    if (Math.abs(dx) > 90 && Math.abs(t.clientY - start.y) < 50) go(dx < 0 ? next : prev);
  };
  /** The owner tapped "Use this take" on the take on screen. A first take is in the book before that, but not confirmed. */
  const confirmed = !!take && scene.kept_photo_id === take.photoId && scene.status === "approved";
  // Before the first take, the shot card comes first: on a phone you arrive at the spot and need the pose
  // and angle, not an empty frame. Once there is a take, the photo leads so you can compare it with the card.
  const frame = (
    <figure className="overflow-hidden rounded border-2 border-dashed border-board bg-sheet">
      {take ? (
        <button
          type="button"
          className="block w-full cursor-zoom-in"
          onClick={() =>
            setViewer({
              url: take.url,
              alt: `${scene.scene_title} at ${scene.landmark_name}`,
            })
          }
          aria-label="View this take full screen"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed S3 URL, not a static asset */}
          <img src={take.url} alt={`${scene.scene_title} at ${scene.landmark_name}`} className="aspect-[4/5] w-full object-cover" />
        </button>
      ) : (
        <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 p-6 text-center text-slate">
          {!scenery && <StickFigure />}
          <p className="text-sm">{scenery ? "Your shot of the landmark goes here." : "Your shot goes here."}</p>
        </div>
      )}
    </figure>
  );
  return (
    <div className="flex w-full max-w-2xl flex-col gap-5" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <div className="flex items-center justify-between gap-3">
        <Link href={`/trips/${id}`} className="inline-flex min-h-11 items-center whitespace-nowrap text-sm underline underline-offset-4">
          ← Storyboard
        </Link>
        {siblings.length > 1 && here >= 0 && (
          <nav aria-label="Scenes" className="flex items-center gap-1 text-sm">
            <button
              type="button"
              className="btn-secondary min-h-10 px-3"
              disabled={!prev || busy}
              onClick={() => go(prev)}
              aria-label={prev ? `Previous scene: ${prev.landmark_name}` : "No previous scene"}
            >
              ‹
            </button>
            <span className="whitespace-nowrap px-1 tabular-nums">
              {here + 1} / {siblings.length}
            </span>
            <button
              type="button"
              className="btn-secondary min-h-10 px-3"
              disabled={!next || busy}
              onClick={() => go(next)}
              aria-label={next ? `Next scene: ${next.landmark_name}` : "No next scene"}
            >
              ›
            </button>
          </nav>
        )}
        {scene.landmark_lat != null && scene.landmark_lng != null && (
          <a
            href={directionsUrl(scene.landmark_lat, scene.landmark_lng)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary min-h-10 px-3 text-sm"
            aria-label={`Walking directions to ${scene.landmark_name} (opens maps)`}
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
            {/* The pin alone on phones (the link is named for screen readers), so the row never squeezes. */}
            <span className="hidden sm:inline">Directions</span>
          </a>
        )}
      </div>

      {take && frame}
      {!take && <LandmarkPreview preview={previews[sceneId]} sceneId={sceneId} name={scene.landmark_name} label="Look for this" />}

      <button type="button" className="btn-secondary w-full" onClick={() => setShooting(true)} disabled={busy}>
        <span>
          🎬 Shooting mode<span className="hidden sm:inline">: pose and shutter, nothing else</span>
        </span>
      </button>
      <CastLine plan={plan} index={scene.order_index} />
      <ShotCard
        cast={plan?.cast}
        card={{
          scene: scene.order_index + 1,
          location: scene.landmark_name,
          title: scene.scene_title,
          beat: scene.story_beat,
          pose: scene.pose,
          angle: scene.angle,
          expression: scene.expression,
          prop: scene.prop,
          dialogue: scene.dialogue,
          take: take?.number ?? 1,
          note: note?.note,
        }}
      />

      {!take && scene.status === "todo" && (
        <p className="text-sm">
          <button
            type="button"
            className="btn px-0 text-sm underline underline-offset-4"
            disabled={swap === "The director is rethinking this shot…"}
            onClick={differentShot}
          >
            Can&apos;t do this shot here? Get a different one
          </button>
          {swap && (
            <span role="status" className="block text-slate">
              {swap}
            </span>
          )}
        </p>
      )}
      {take ? (
        <details className="rounded border border-board bg-sheet">
          <summary className="title cursor-pointer px-4 py-3 text-md">How to frame it</summary>
          <FrameGuide
            key={scenery ? "scenery" : "people"}
            card={scene}
            landmark={scene.landmark_name}
            people={plan?.cast.length ?? 1}
            lead={plan?.cast[scene.order_index % plan.cast.length]?.role}
            scenery={scenery}
            onScenery={setScenery}
          />
        </details>
      ) : (
        <FrameGuide
          key={scenery ? "scenery" : "people"}
          card={scene}
          landmark={scene.landmark_name}
          people={plan?.cast.length ?? 1}
          lead={plan?.cast[scene.order_index % plan.cast.length]?.role}
          scenery={scenery}
          onScenery={setScenery}
        />
      )}
      {scenery && (
        <p className="flex flex-wrap items-center gap-x-3 border-l-4 border-tape pl-3 text-sm" role="status">
          <span>Scenery-only shot: the director won&apos;t ask for a person.</span>
          <button type="button" className="btn px-0 text-sm underline underline-offset-4" onClick={() => setScenery(false)}>
            Put people back
          </button>
        </p>
      )}

      {!take && frame}
      {take && (
        <section aria-label="Choose your take" className="space-y-3">
          <p className="notice">
            {confirmed
              ? "This take is selected."
              : scene.kept_photo_id === take.photoId
                ? "Your first take is in the storybook for now. Tap Use this take to confirm it, or shoot another."
                : scene.kept_photo_id
                  ? "Your earlier choice stays in the book. This retake is private."
                  : "This take is private until you choose it."}{" "}
            If this book is shared, readers will see your choice.
          </p>
          {history.length > 1 && (
            <>
              <div className="flex items-center justify-between gap-3">
                <h2 className="title text-lg">Choose your take</h2>
                <button
                  type="button"
                  className="text-sm font-bold underline underline-offset-4"
                  onClick={() => setPair(pair ? null : [history[0]!.photoId, history[1]!.photoId])}
                >
                  {pair ? "Show all takes" : "Compare two side by side"}
                </button>
              </div>
              {pair && (
                <div className="grid grid-cols-2 gap-2" data-noswipe>
                  {pair.map((pid, side) => {
                    const row = history.find((h) => h.photoId === pid) ?? history[side]!;
                    return (
                      <div key={side} className="space-y-1.5">
                        <select
                          aria-label={side ? "Right take" : "Left take"}
                          className="field min-h-9 py-1 text-sm"
                          value={row.photoId}
                          onChange={(e) => setPair(side ? [pair[0], e.target.value] : [e.target.value, pair[1]])}
                        >
                          {history.map((h) => (
                            <option key={h.photoId} value={h.photoId}>
                              Take {h.number}
                              {scene.kept_photo_id === h.photoId ? " (kept)" : ""}
                            </option>
                          ))}
                        </select>
                        <button type="button" className="block w-full cursor-zoom-in" onClick={() => setViewer({ url: row.url, alt: "Take " + row.number })} aria-label={`View take ${row.number} full screen`}>
                          {/* eslint-disable-next-line @next/next/no-img-element -- signed owner-only photo */}
                          <img src={row.url} alt={"Take " + row.number} className="aspect-[4/5] w-full rounded bg-slab object-contain" />
                        </button>
                        <button
                          type="button"
                          className={scene.kept_photo_id === row.photoId ? "btn w-full border-2 border-ink text-sm" : "btn-secondary w-full text-sm"}
                          disabled={busy || scene.kept_photo_id === row.photoId}
                          onClick={() => keepTake(row)}
                        >
                          {scene.kept_photo_id === row.photoId ? "✓ Kept" : "Use take " + row.number}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
              <div className={pair ? "hidden" : "grid grid-cols-2 gap-3 sm:grid-cols-3"}>
                {history.map((row) => (
                  <button
                    type="button"
                    key={row.photoId}
                    data-photo={row.photoId}
                    className="rounded border border-board bg-sheet p-2 text-sm aria-pressed:border-ink aria-pressed:shadow-[inset_0_-4px_var(--color-tape)]"
                    disabled={busy || scene.kept_photo_id === row.photoId}
                    aria-pressed={scene.kept_photo_id === row.photoId}
                    onClick={() => keepTake(row)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- signed owner-only photo */}
                    <img src={row.url} alt={"Take " + row.number} loading="lazy" className="mb-2 aspect-square w-full rounded object-contain" />
                    {scene.kept_photo_id === row.photoId ? "✓ Kept" : "Use take " + row.number}
                  </button>
                ))}
              </div>
              {take.number > history.length && <p className="text-xs text-slate">Showing the most recent {history.length} takes.</p>}
              {pick && pick !== "busy" ? (
                <div className="space-y-2 rounded border-l-4 border-tape bg-sheet p-3 text-sm" role="status">
                  {pick.best && <p className="title text-md">The director&apos;s pick: take {pick.best.number}</p>}
                  <p>{pick.why}</p>
                  {pick.best &&
                    (() => {
                      const row = history.find((h) => h.photoId === pick.best!.photoId);
                      if (!row) return null;
                      return scene.kept_photo_id === row.photoId ? (
                        <p className="font-bold">✓ That&apos;s the take you kept.</p>
                      ) : (
                        <button type="button" className="btn-secondary w-full" disabled={busy} onClick={() => keepTake(row)}>
                          Use take {row.number}
                        </button>
                      );
                    })()}
                  <p className="text-xs text-slate">It&apos;s advice only. Keep whichever take you like.</p>
                </div>
              ) : (
                <button type="button" className="btn-secondary w-full" disabled={busy || pick === "busy"} onClick={compare}>
                  {pick === "busy" ? "The director is comparing your takes…" : "Ask the director to compare takes"}
                </button>
              )}
            </>
          )}
        </section>
      )}

      <div aria-live="polite" className="min-h-6 space-y-2 text-sm">
        {phase.kind === "working" && <p className="text-slate">{phase.label}</p>}
        {phase.kind !== "working" && confirmed && <p className="font-bold">✓ In the can. This take goes in your storybook.</p>}
        {phase.kind !== "working" && !confirmed && note?.verdict === "approve" && <p>The director likes it. Keep this take, or shoot another.</p>}
        {phase.kind !== "working" && !confirmed && note?.verdict === "retake" && (
          <p>
            <span className="font-bold text-take">The director suggests a retake.</span> You can still keep this one if you like it.
          </p>
        )}
        {phase.kind !== "working" && note && (note.score || note.tips?.length) ? (
          <div className="rounded border border-board/60 bg-sheet p-3 text-sm">
            {note.score ? (
              <p>
                <span className="font-bold">Matches the card:</span>{" "}
                <span aria-hidden="true" className="tracking-widest">
                  {"●".repeat(note.score)}
                  <span className="text-board">{"●".repeat(5 - note.score)}</span>
                </span>{" "}
                <span className="text-slate">{note.score} of 5</span>
              </p>
            ) : null}
            {note.tips?.length ? (
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {note.tips.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
        {phase.kind === "error" && (
          <div role="alert" className="alert space-y-2">
            <p>{phase.message}</p>
            {retry && (
              <button type="button" className="btn-secondary w-full" onClick={() => sendTake(retry)}>
                Try again with the same photo
              </button>
            )}
          </div>
        )}
      </div>

      {take && !note && !confirmed && phase.kind !== "working" && (
        <button type="button" className="btn-secondary w-full" onClick={askDirector}>
          Ask the director about this take
        </button>
      )}

      {/* Opens once the main take is kept; stays open after a retake so existing extras can still be managed. */}
      {(scene.status === "approved" || extras.length > 0) && (
        <section aria-labelledby="extras-heading" className="card space-y-3 p-4">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="extras-heading" className="title text-lg">
              Extra shots
            </h2>
            <span className="text-xs text-slate">
              {extras.length} of {EXTRAS_PER_SCENE}
            </span>
          </div>
          <p className="text-sm text-slate">More photos from this spot. They appear as small snapshots under your main take in the storybook.</p>
          {extras.length > 0 && (
            <ul className="grid grid-cols-4 gap-2">
              {extras.map((x, n) => (
                <li key={x.id} className="relative">
                  <button
                    type="button"
                    className="block w-full cursor-zoom-in"
                    onClick={() => setViewer({ url: x.url, alt: `Extra shot ${n + 1}` })}
                    aria-label={`View extra shot ${n + 1} full screen`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed S3 URL */}
                    <img src={x.url} alt={`Extra shot ${n + 1}`} className="aspect-square w-full rounded border border-ink/20 object-cover" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeExtra(x)}
                    disabled={busy}
                    aria-label={`Remove extra shot ${n + 1}`}
                    className="absolute -right-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full border border-ink bg-paper text-sm font-bold shadow"
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}
          <input ref={extrasInput} type="file" accept="image/*" multiple className="hidden" onChange={onExtras} />
          {extras.length < EXTRAS_PER_SCENE && (
            <button type="button" className="btn-secondary w-full" disabled={busy} onClick={() => extrasInput.current?.click()}>
              + Add more photos
            </button>
          )}
        </section>
      )}

      {scene.status === "approved" && phase.kind !== "working" && (
        <section aria-label="Next stop" className="space-y-2 rounded border-2 border-ink bg-sheet p-4">
          {upNext ? (
            <>
              <p className="text-xs uppercase tracking-wide text-slate">Next stop · scene {upNext.order_index + 1}</p>
              <p className="title text-lg wrap-anywhere">{upNext.landmark_name}</p>
              {walk && (
                <p className="text-sm text-slate">
                  {aboutDistance(walk.metres)} · about {walk.minutes} min on foot
                </p>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                <Link href={`/trips/${id}/shoot/${upNext.id}`} className="btn-primary min-w-fit flex-1 whitespace-nowrap">
                  Go to scene {upNext.order_index + 1} →
                </Link>
                {upNext.landmark_lat != null && upNext.landmark_lng != null && (
                  <a
                    href={directionsUrl(upNext.landmark_lat, upNext.landmark_lng)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary min-w-fit flex-1 whitespace-nowrap"
                  >
                    Directions ↗
                  </a>
                )}
              </div>
            </>
          ) : (
            <>
              <p className="title text-lg">
                {siblings.some((r) => r.id !== sceneId && !isDone(r, skipped)) ? "Last stop on the walk" : "That's a wrap!"}
              </p>
              <p className="text-sm">
                {siblings.some((r) => r.id !== sceneId && !isDone(r, skipped))
                  ? "Some earlier scenes still need a take. Check the storyboard."
                  : "Every scene is kept or skipped. Time to make your storybook."}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Link href={`/trips/${id}/view`} className="btn-primary min-w-fit flex-1 whitespace-nowrap">
                  Open the storybook
                </Link>
                <Link href={`/trips/${id}`} className="btn-secondary min-w-fit flex-1 whitespace-nowrap">
                  Storyboard
                </Link>
              </div>
            </>
          )}
        </section>
      )}

      {offlineCopy && (
        <p role="status" className="notice">
          <span className="font-bold">No signal: this is the copy saved on your phone.</span> Shoot as normal. Photos wait here and upload
          when signal returns; the director&apos;s note comes after that.
        </p>
      )}
      {queued && (
        <p role="status" className="notice">
          {queued}
        </p>
      )}
      <PendingUploads tripId={id} sceneId={sceneId} onUploaded={afterUpload} />

      <div className="sticky bottom-0 -mx-5 flex flex-col gap-3 border-t border-board/60 bg-paper/95 px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:flex-row">
        <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={onFile} />
        <input ref={galleryInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onFile} />
        {take && !confirmed && (
          <button
            type="button"
            className={`${note?.verdict === "retake" ? "btn-secondary" : "btn-primary"} flex-1`}
            disabled={busy}
            onClick={() => keepTake()}
          >
            Use this take
          </button>
        )}
        <button
          type="button"
          className={`${take && note?.verdict !== "retake" ? "btn-secondary" : "btn-primary"} flex-1`}
          disabled={busy}
          onClick={() => cameraInput.current?.click()}
        >
          {take ? `Retake (take ${take.number + 1})` : "Take photo"}
        </button>
        <button type="button" className="btn-secondary flex-1" disabled={busy} onClick={() => galleryInput.current?.click()}>
          {take ? "Retake from gallery" : "Upload from gallery"}
        </button>
      </div>
      {viewer && <PhotoViewer url={viewer.url} alt={viewer.alt} onClose={() => setViewer(null)} />}
      {shooting && (
        <ShootingMode
          card={scene}
          title={scene.scene_title}
          landmark={scene.landmark_name}
          scene={scene.order_index + 1}
          total={siblings.length || 1}
          people={scenery ? 0 : (plan?.cast.length ?? 1)}
          cast={plan?.cast}
          take={(take?.number ?? 0) + 1}
          onShoot={() => cameraInput.current?.click()}
          onPrev={prev && !busy ? () => go(prev) : undefined}
          onNext={next && !busy ? () => go(next) : undefined}
          onClose={closeShooting}
        />
      )}
    </div>
  );
}

/** Full-screen look at a photo. Tap anywhere, the ✕ or press Escape to close. */
function PhotoViewer({ url, alt, onClose }: { url: string; alt: string; onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    close.current?.focus();
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", key);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={alt}
      data-noswipe
      className="fixed inset-0 z-50 flex items-center justify-center bg-slab/95 p-2"
      onClick={onClose}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed S3 URL */}
      <img src={url} alt={alt} className="max-h-full max-w-full object-contain" />
      <button
        ref={close}
        type="button"
        onClick={onClose}
        aria-label="Close photo"
        className="absolute right-3 top-[max(0.75rem,env(safe-area-inset-top))] flex size-11 items-center justify-center rounded-full border border-onslab bg-slab text-lg text-onslab"
      >
        ✕
      </button>
    </div>
  );
}

function StickFigure() {
  return (
    <svg
      width="72"
      height="96"
      viewBox="0 0 72 96"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      aria-hidden
      className="text-board"
    >
      <circle cx="36" cy="14" r="9" />
      <path d="M36 23v34M36 33l-16 12M36 33l14 -10M36 57l-12 30M36 57l12 30" />
    </svg>
  );
}
