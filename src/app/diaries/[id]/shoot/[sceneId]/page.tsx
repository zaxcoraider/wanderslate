"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { RequireAuth } from "@/components/require-auth";
import { ShotCard } from "@/components/shot-card";
import { backend, friendlyError } from "@/lib/backend";
import { PhotoError, preparePhoto } from "@/lib/prepare-photo";
import type { SceneRow } from "@/lib/types";

export default function ShootPage() {
  return <RequireAuth>{() => <Shoot />}</RequireAuth>;
}

type Phase = { kind: "idle" } | { kind: "working"; label: string } | { kind: "done" } | { kind: "error"; message: string };

function Shoot() {
  const { id, sceneId } = useParams<{ id: string; sceneId: string }>();
  const [scene, setScene] = useState<SceneRow | null | undefined>(undefined);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void (async () => {
      const { data, error } = await backend()
        .from("scenes")
        .select("id, order_index, landmark_name, scene_title, story_beat, pose, angle, expression, prop, dialogue, status")
        .eq("id", sceneId)
        .eq("diary_id", id)
        .maybeSingle();
      if (error) return setPhase({ kind: "error", message: friendlyError(error) });
      setScene((data as SceneRow | null) ?? null);
      const res = await fetch(`/api/photos?scene_id=${sceneId}`).then((r) => r.json()).catch(() => null);
      if (res?.ok && res.photo) setPhotoUrl(res.photo.url);
    })();
  }, [id, sceneId]);

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      setPhase({ kind: "working", label: "Preparing your photo…" });
      const prepared = await preparePhoto(file);

      setPhase({ kind: "working", label: "Uploading…" });
      const link = await postJson("/api/photos/upload-url", { scene_id: sceneId, content_type: "image/jpeg", size: prepared.blob.size });
      const put = await fetch(link.url, { method: "PUT", body: prepared.blob, headers: { "content-type": "image/jpeg" } });
      if (!put.ok) throw new PhotoError("The upload didn't finish. Check your connection and try again.");

      const saved = await postJson("/api/photos/confirm", { scene_id: sceneId, key: link.key, width: prepared.width, height: prepared.height });
      setPhotoUrl(saved.view_url);
      setPhase({ kind: "done" });
    } catch (err) {
      setPhase({ kind: "error", message: err instanceof PhotoError ? err.message : "Something went wrong. Check your connection and try again." });
    }
  }

  if (scene === undefined && phase.kind !== "error") return <p className="pt-10 text-slate">Loading the shot card…</p>;
  if (!scene)
    return (
      <div className="space-y-4 pt-10">
        <p>{phase.kind === "error" ? phase.message : "We couldn't find that scene."}</p>
        <Link href={`/diaries/${id}`} className="btn-secondary">
          Back to the storyboard
        </Link>
      </div>
    );

  const busy = phase.kind === "working";
  return (
    <div className="space-y-5 pt-6">
      <Link href={`/diaries/${id}`} className="text-sm underline underline-offset-4">
        ← Storyboard
      </Link>

      <figure className="overflow-hidden rounded border-2 border-dashed border-board bg-white">
        {photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- short-lived signed S3 URL, not a static asset
          <img src={photoUrl} alt={`${scene.scene_title} at ${scene.landmark_name}`} className="aspect-[4/5] w-full object-cover" />
        ) : (
          <div className="flex aspect-[4/5] w-full flex-col items-center justify-center gap-3 p-6 text-center text-slate">
            <StickFigure />
            <p className="text-sm">Your shot goes here.</p>
          </div>
        )}
      </figure>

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
        }}
      />

      <div aria-live="polite" className="min-h-6 text-sm">
        {phase.kind === "working" && <p className="text-slate">{phase.label}</p>}
        {phase.kind === "done" && <p>Saved. The director&apos;s notes arrive in a later update.</p>}
        {phase.kind === "error" && (
          <p role="alert" className="border-l-4 border-take pl-3 text-take">
            {phase.message}
          </p>
        )}
      </div>

      <div className="sticky bottom-0 -mx-5 flex flex-col gap-3 border-t border-board/60 bg-paper/95 px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:flex-row">
        <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={onFile} />
        <input ref={galleryInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onFile} />
        <button type="button" className="btn-primary flex-1" disabled={busy} onClick={() => cameraInput.current?.click()}>
          {photoUrl ? "Retake" : "Take photo"}
        </button>
        <button type="button" className="btn-secondary flex-1" disabled={busy} onClick={() => galleryInput.current?.click()}>
          Upload from gallery
        </button>
      </div>
    </div>
  );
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
