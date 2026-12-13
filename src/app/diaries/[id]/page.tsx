"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { RequireAuth } from "@/components/require-auth";
import { ShotCard } from "@/components/shot-card";
import { backend, friendlyError } from "@/lib/backend";
import { STYLE_INFO } from "@/lib/schemas";
import { templateScenes } from "@/lib/template-script";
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
  const [writing, setWriting] = useState(false);
  const [version, setVersion] = useState(0); // bump to reload

  useEffect(() => {
    let alive = true;
    void (async () => {
      const db = backend();
      const [d, s] = await Promise.all([
        db.from("diaries").select("id, title, place_name, style, scene_count, status, created_at").eq("id", id).maybeSingle(),
        db.from("scenes").select("id, order_index, landmark_name, scene_title, story_beat, pose, angle, prop, dialogue, status").eq("diary_id", id).order("order_index"),
      ]);
      if (!alive) return;
      if (d.error || s.error) {
        setError(friendlyError(d.error ?? s.error));
        return setState("error");
      }
      if (!d.data) return setState("missing");
      setDiary(d.data as DiaryRow);
      setScenes((s.data ?? []) as SceneRow[]);
      setState("ready");
    })();
    return () => {
      alive = false;
    };
  }, [id, version]);

  async function useReadyMadeScript() {
    if (!diary) return;
    setWriting(true);
    setError(null);
    const rows = templateScenes(diary.style, diary.scene_count).map((s) => ({ ...s, diary_id: diary.id }));
    const ins = await backend().from("scenes").insert(rows);
    if (!ins.error) await backend().from("diaries").update({ status: "shooting", updated_at: new Date().toISOString() }).eq("id", diary.id);
    setWriting(false);
    if (ins.error) return setError(friendlyError(ins.error));
    setVersion((v) => v + 1);
  }

  if (state === "loading") return <p className="pt-10 text-slate">Loading the storyboard…</p>;
  if (state === "missing")
    return (
      <div className="space-y-4 pt-10">
        <p>We couldn&apos;t find that diary. It may have been deleted, or it belongs to another account.</p>
        <Link href="/diaries" className="btn-secondary">
          Back to my diaries
        </Link>
      </div>
    );
  if (state === "error" || !diary)
    return (
      <p role="alert" className="pt-10 text-take">
        {error}
      </p>
    );

  return (
    <div className="space-y-6 pt-6">
      <div>
        <p className="text-xs text-slate">
          {STYLE_INFO[diary.style].name} · {diary.place_name}
        </p>
        <h1 className="title text-2xl">{diary.title}</h1>
      </div>

      {scenes.length === 0 ? (
        <section className="space-y-4 rounded border-2 border-dashed border-board p-6">
          <h2 className="title text-lg">The script isn&apos;t written yet</h2>
          <p className="text-sm">
            Soon the AI will write a story across real landmarks in {diary.place_name}. For now, you can start with a
            ready-made {STYLE_INFO[diary.style].name.toLowerCase()} script that works anywhere.
          </p>
          {error && (
            <p role="alert" className="text-sm text-take">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn-secondary" disabled title="Coming soon">
              Write the script
            </button>
            <button type="button" className="btn-primary" onClick={useReadyMadeScript} disabled={writing}>
              {writing ? "Setting the scenes…" : "Use a ready-made script"}
            </button>
          </div>
        </section>
      ) : (
        <>
          <ol className="space-y-5">
            {scenes.map((s, i) => (
              <li key={s.id} className="drop-in" style={{ animationDelay: `${i * 90}ms` }}>
                <ShotCard
                  card={{
                    scene: s.order_index + 1,
                    location: s.landmark_name,
                    title: s.scene_title,
                    beat: s.story_beat,
                    pose: s.pose,
                    angle: s.angle,
                    prop: s.prop,
                    dialogue: s.dialogue,
                  }}
                />
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-xs text-slate">{s.status === "todo" ? "Not shot yet" : s.status === "shot" ? "Shot" : "Approved"}</span>
                  <Link href={`/diaries/${diary.id}/shoot/${s.id}`} className="btn-secondary text-sm">
                    {s.status === "todo" ? "Shoot this scene" : "Retake"}
                  </Link>
                </div>
              </li>
            ))}
          </ol>
          <Link href={`/diaries/${diary.id}/view`} className="btn-primary w-full">
            Open the diary
          </Link>
        </>
      )}
    </div>
  );
}
