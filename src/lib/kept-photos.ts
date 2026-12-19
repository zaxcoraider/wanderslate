import { EXTRAS_PER_SCENE } from "./schemas";

export type BookPhoto = {
  id: string;
  scene_id: string;
  s3_key: string;
  width: number | null;
  height: number | null;
  created_at: string;
  kind: "take" | "extra";
};
type Selection = { id: string; kept_photo_id: string | null };

/** Newest first. A retake remains a private draft until the owner explicitly keeps it. */
export function pickPhotos(scenes: Selection[], rows: BookPhoto[]) {
  const chosen = new Map(scenes.map((s) => [s.id, s.kept_photo_id]));
  const kept = new Map<string, BookPhoto>();
  const extras = new Map<string, BookPhoto[]>();
  for (const p of rows) {
    if (p.kind === "take" && chosen.get(p.scene_id) === p.id) kept.set(p.scene_id, p);
  }
  for (const p of rows) {
    if (p.kind !== "extra" || !kept.has(p.scene_id)) continue;
    const list = extras.get(p.scene_id) ?? [];
    if (list.length < EXTRAS_PER_SCENE) list.unshift(p);
    extras.set(p.scene_id, list);
  }
  const keys = new Set([...kept.values(), ...[...extras.values()].flat()].map((p) => p.s3_key));
  return { kept, extras, keys };
}
