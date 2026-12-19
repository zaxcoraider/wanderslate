"use client";

import Link from "next/link";
import { directionsUrl } from "@/lib/maps";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { RequireAuth } from "@/components/require-auth";
import { ShotCard } from "@/components/shot-card";
import { backend, friendlyError } from "@/lib/backend";
import { PhotoError, preparePhoto } from "@/lib/prepare-photo";
import { EXTRAS_PER_SCENE } from "@/lib/schemas";
import type { SceneRow } from "@/lib/types";

export default function ShootPage() {
  return <RequireAuth>{() => <Shoot />}</RequireAuth>;
}

type Phase = { kind: "idle" } | { kind: "working"; label: string } | { kind: "error"; message: string };

/** The director's answer for the current take. verdict null = no verdict (paused, limit, fallback). */
type Note = { verdict: "approve" | "retake" | null; note: string };
type Take = { photoId: string; url: string; number: number };
type Extra = { id: string; url: string };

function Shoot() {
  const { id, sceneId } = useParams<{ id: string; sceneId: string }>();
  const [scene, setScene] = useState<SceneRow | null | undefined>(undefined);
  const [take, setTake] = useState<Take | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const extrasInput = useRef<HTMLInputElement>(null);
  const [extras, setExtras] = useState<Extra[]>([]);

  useEffect(() => {
    void (async () => {
      const { data, error } = await backend()
        .from("scenes")
        .select("id, order_index, landmark_name, landmark_lat, landmark_lng, scene_title, story_beat, pose, angle, expression, prop, dialogue, status")
        .eq("id", sceneId)
        .eq("diary_id", id)
        .maybeSingle();
      if (error) return setPhase({ kind: "error", message: friendlyError(error) });
      setScene((data as SceneRow | null) ?? null);
      const res = await fetch(`/api/photos?scene_id=${sceneId}`).then((r) => r.json()).catch(() => null);
      if (res?.ok) setExtras(res.extras ?? []);
      if (res?.ok && res.photo) {
        setTake({ photoId: res.photo.id, url: res.photo.url, number: res.takes });
        if (res.note) setNote(res.note);
      }
    })();
  }, [id, sceneId]);

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const saved = await uploadPhoto(sceneId, file, "take", (label) => setPhase({ kind: "working", label }));
      setTake((t) => ({ photoId: saved.photo_id, url: saved.view_url, number: (t?.number ?? 0) + 1 }));
      setNote(null);
      setScene((sc) => (sc ? { ...sc, status: "shot" } : sc));

      setPhase({ kind: "working", label: "The director is looking at your take…" });
      const res = await postJson(`/api/photos/${saved.photo_id}/note`, {}).catch(() => null);
      setNote(res ? { verdict: res.verdict, note: res.note } : { verdict: null, note: "The director stepped out for a moment. Compare your shot with the card, and keep it if you like it." });
      setPhase({ kind: "idle" });
    } catch (err) {
      setPhase({ kind: "error", message: err instanceof PhotoError ? err.message : "Something went wrong. Check your connection and try again." });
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
          ? { kind: "error", message: `Added ${added}. A scene holds ${EXTRAS_PER_SCENE} extra shots, so we skipped the rest.` }
          : { kind: "idle" },
      );
    } catch (err) {
      const why = err instanceof PhotoError ? err.message : "Something went wrong. Check your connection and try again.";
      setPhase({ kind: "error", message: added > 0 ? `Added ${added}, then: ${why}` : why });
    }
  }

  async function removeExtra(x: Extra) {
    setPhase({ kind: "working", label: "Removing the photo…" });
    const res = await fetch(`/api/photos/${x.id}`, { method: "DELETE" }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as { ok: boolean; message?: string } | null;
    if (!res?.ok || !body?.ok) return setPhase({ kind: "error", message: body?.message ?? "We couldn't remove that photo. Check your connection and try again." });
    setExtras((xs) => xs.filter((y) => y.id !== x.id));
    setPhase({ kind: "idle" });
  }

  async function askDirector() {
    if (!take) return;
    setPhase({ kind: "working", label: "The director is looking at your take…" });
    const res = await postJson(`/api/photos/${take.photoId}/note`, {}).catch(() => null);
    setNote(res ? { verdict: res.verdict, note: res.note } : { verdict: null, note: "The director stepped out for a moment. Try again in a minute." });
    setPhase({ kind: "idle" });
  }

  async function keepTake() {
    if (!take) return;
    try {
      setPhase({ kind: "working", label: "Saving your take…" });
      await postJson(`/api/scenes/${sceneId}/approve`, { photo_id: take.photoId });
      setScene((sc) => (sc ? { ...sc, status: "approved" } : sc));
      setPhase({ kind: "idle" });
    } catch (err) {
      setPhase({ kind: "error", message: err instanceof PhotoError ? err.message : "We couldn't save that. Check your connection and try again." });
    }
  }

  if (scene === undefined && phase.kind !== "error") return <p className="mx-auto w-full max-w-3xl pt-4 text-slate">Loading the shot card…</p>;
  if (!scene)
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 pt-4">
        <p>{phase.kind === "error" ? phase.message : "We couldn't find that scene."}</p>
        <Link href={`/trips/${id}`} className="btn-secondary">
          Back to the storyboard
        </Link>
      </div>
    );

  const busy = phase.kind === "working";
  // Before the first take, the shot card comes first: on a phone you arrive at the spot and need the pose
  // and angle, not an empty frame. Once there is a take, the photo leads so you can compare it with the card.
  const frame = (
    <figure className="overflow-hidden rounded border-2 border-dashed border-board bg-white">
      {take ? (
        // eslint-disable-next-line @next/next/no-img-element -- short-lived signed S3 URL, not a static asset
        <img src={take.url} alt={`${scene.scene_title} at ${scene.landmark_name}`} className="aspect-[4/5] w-full object-cover" />
      ) : (
        <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 p-6 text-center text-slate">
          <StickFigure />
          <p className="text-sm">Your shot goes here.</p>
        </div>
      )}
    </figure>
  );
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <Link href={`/trips/${id}`} className="text-sm underline underline-offset-4">
          ← Storyboard
        </Link>
        {scene.landmark_lat != null && scene.landmark_lng != null && (
          <a
            href={directionsUrl(scene.landmark_lat, scene.landmark_lng)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary min-h-10 px-3 text-sm"
            aria-label={`Walking directions to ${scene.landmark_name} (opens maps)`}
          >
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M8 1.5c-2.5 0-4.5 2-4.5 4.4C3.5 9.3 8 14.5 8 14.5s4.5-5.2 4.5-8.6c0-2.4-2-4.4-4.5-4.4Z" fill="none" stroke="currentColor" strokeWidth="1.6" /><circle cx="8" cy="6" r="1.6" fill="currentColor" /></svg>
            Directions
          </a>
        )}
      </div>

      {take && frame}

      <ShotCard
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

      {!take && frame}

      <div aria-live="polite" className="min-h-6 space-y-2 text-sm">
        {phase.kind === "working" && <p className="text-slate">{phase.label}</p>}
        {phase.kind !== "working" && scene.status === "approved" && <p className="font-bold">✓ In the can. This take goes in your storybook.</p>}
        {phase.kind !== "working" && scene.status !== "approved" && note?.verdict === "approve" && <p>The director likes it. Keep this take, or shoot another.</p>}
        {phase.kind !== "working" && scene.status !== "approved" && note?.verdict === "retake" && (
          <p>
            <span className="font-bold text-take">Director says: retake.</span> You can still keep this one if you like it.
          </p>
        )}
        {phase.kind === "error" && (
          <p role="alert" className="border-l-4 border-take pl-3 text-take">
            {phase.message}
          </p>
        )}
      </div>

      {take && !note && scene.status !== "approved" && phase.kind !== "working" && (
        <button type="button" className="btn-secondary w-full" onClick={askDirector}>
          Ask the director about this take
        </button>
      )}

      {/* Opens once the main take is kept; stays open after a retake so existing extras can still be managed. */}
      {(scene.status === "approved" || extras.length > 0) && (
        <section aria-labelledby="extras-heading" className="space-y-3 rounded border border-board/60 bg-white p-4">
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
                  {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed S3 URL */}
                  <img src={x.url} alt={`Extra shot ${n + 1}`} className="aspect-square w-full rounded border border-ink/20 object-cover" />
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
        <Link href={`/trips/${id}`} className="btn-secondary w-full">
          Back to the storyboard
        </Link>
      )}

      <div className="sticky bottom-0 -mx-5 flex flex-col gap-3 border-t border-board/60 bg-paper/95 px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:flex-row">
        <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={onFile} />
        <input ref={galleryInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onFile} />
        {take && scene.status !== "approved" && (
          <button type="button" className={`${note?.verdict === "retake" ? "btn-secondary" : "btn-primary"} flex-1`} disabled={busy} onClick={keepTake}>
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
    </div>
  );
}

/** Prepares (JPEG, no EXIF), uploads both copies, then records the photo. Throws PhotoError with a sentence for people. */
async function uploadPhoto(sceneId: string, file: File, kind: "take" | "extra", progress: (label: string) => void) {
  progress("Preparing your photo…");
  const prepared = await preparePhoto(file);
  progress("Uploading…");
  const link = await postJson("/api/photos/upload-url", { scene_id: sceneId, content_type: "image/jpeg", size: prepared.blob.size });
  const puts = await Promise.all([
    fetch(link.url, { method: "PUT", body: prepared.blob, headers: { "content-type": "image/jpeg" } }),
    fetch(link.small_url, { method: "PUT", body: prepared.small, headers: { "content-type": "image/jpeg" } }),
  ]);
  if (puts.some((r) => !r.ok)) throw new PhotoError("The upload didn't finish. Check your connection and try again.");
  return postJson("/api/photos/confirm", { scene_id: sceneId, key: link.key, width: prepared.width, height: prepared.height, kind }) as Promise<{
    photo_id: string;
    view_url: string;
  }>;
}

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.ok) throw new PhotoError(json?.message ?? "Something went wrong. Try again.");
  return json;
}

function StickFigure() {
  return (
    <svg width="72" height="96" viewBox="0 0 72 96" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden className="text-board">
      <circle cx="36" cy="14" r="9" />
      <path d="M36 23v34M36 33l-16 12M36 33l14 -10M36 57l-12 30M36 57l12 30" />
    </svg>
  );
}
