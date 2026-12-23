import "server-only";
import { ROLES } from "@/lib/planner";
import { applyEdits, readEdits, swapMain } from "@/lib/book-edits";

import { createHash } from "node:crypto";
import { generateText, Output } from "ai";
import { ACT_HEADINGS, actStarts, type Book, type BookPage, type PhotoRef, sameLine, type SceneLayout, type StoredPage, illustrate } from "@/lib/book";
import { pickPhotos, type BookPhoto as PhotoRow } from "@/lib/kept-photos";
import { type StoryStyle } from "@/lib/schemas";
import { sceneTitle } from "@/lib/titles";
import { aiResting, estimateCost, MODEL_ID, noteAiFailure, noteAiSuccess, storyModel } from "./ai";
import { bookArt, stickerKey } from "./art";
import { AI_TIMEOUT_MS, CAPTION_PROMPT_VERSION } from "./config";
import { adminDb } from "./db";
import { captionsPrompt, captionsSchema, tidyCaption, type Captions, type SceneForCaption } from "./prompts/captions";
import { memo } from "@/lib/memo";
import { headObject, presignView, smallKey } from "./storage";

type DiaryRow = { id: string; title: string; style: StoryStyle; place_name: string; cover_quote: string | null };
type SceneRow = SceneForCaption & {
  id: string;
  kept_photo_id: string | null;
  order_index: number;
  landmark_lat: number | null;
  landmark_lng: number | null;
  status: string;
};

export type AssembleResult = { pages: number; source: "ai" | "cache" | "template"; costEstimate: number };

// ── Captions (AI, cached, with a fallback) ──────────────────────────────
async function writeCaptions(
  d: DiaryRow,
  scenes: SceneRow[],
  canUseAi: boolean,
): Promise<{ captions: Captions; source: AssembleResult["source"]; cost: number }> {
  const fallback: Captions = {
    cover_quote: d.cover_quote ?? `A ${d.style} in ${d.place_name}.`,
    end_line: "That's a wrap.",
    captions: scenes.map((s) => s.story_beat ?? `${s.scene_title} at ${s.landmark_name}.`),
  };
  const hash = createHash("sha256")
    .update(
      JSON.stringify([
        CAPTION_PROMPT_VERSION,
        MODEL_ID,
        d.style,
        d.title,
        d.cover_quote,
        d.place_name,
        scenes.map((s) => [s.landmark_name, s.scene_title, s.story_beat, s.dialogue]),
      ]),
    )
    .digest("hex");
  const { data: cached } = await adminDb().from("ai_cache").select("response_json").eq("hash", hash).maybeSingle();
  if (cached) return { captions: (cached as { response_json: Captions }).response_json, source: "cache", cost: 0 };
  if (!canUseAi || aiResting()) return { captions: fallback, source: "template", cost: 0 };

  const p = captionsPrompt(d.style, d.title, d.cover_quote, d.place_name, scenes);
  let cost = 0;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await generateText({
        model: storyModel,
        instructions: p.instructions,
        prompt: p.prompt,
        output: Output.object({ schema: captionsSchema(scenes.length) }),
        temperature: attempt === 1 ? 0.7 : 0.3,
        maxOutputTokens: 120 * scenes.length + 200,
        timeout: { totalMs: AI_TIMEOUT_MS },
      });
      cost += estimateCost(res.usage);
      const captions: Captions = {
        cover_quote: tidyCaption(res.output.cover_quote),
        end_line: tidyCaption(res.output.end_line),
        captions: res.output.captions.map(tidyCaption),
      };
      await adminDb().from("ai_cache").upsert({ hash, kind: "captions", response_json: captions, model_id: MODEL_ID }, { onConflict: "hash" });
      noteAiSuccess();
      return { captions, source: "ai", cost };
    } catch (err) {
      console.error(`book: captions attempt ${attempt} failed`, err instanceof Error ? err.message : err);
      noteAiFailure(err);
      if (aiResting()) break;
    }
  }
  return { captions: fallback, source: "template", cost };
}

/** The AI sometimes hands back the scene's spoken line as its caption: then tell the scene's story beat instead. */
function ownCaption(caption: string, s: Pick<SceneRow, "story_beat" | "dialogue">): string {
  return caption && !sameLine(caption, s.dialogue) ? caption : (s.story_beat ?? caption);
}

const smallCopies = memo<boolean>(5000);

async function photoRef(p: PhotoRow | undefined): Promise<PhotoRef | null> {
  if (!p) return null;
  // Photos from before Phase 3 have no small copy; the viewer then uses the full photo. The answer never changes
  // for a photo, so each server checks storage once per photo, not on every storybook load.
  const known = smallCopies.get(p.s3_key);
  const small =
    known ??
    smallCopies.set(
      p.s3_key,
      await headObject(smallKey(p.s3_key)).then(
        () => true,
        () => false,
      ),
    );
  return { key: p.s3_key, small, width: p.width ?? 4, height: p.height ?? 5 };
}

async function tripPhotos(userId: string, scenes: Pick<SceneRow, "id" | "kept_photo_id">[]) {
  if (!scenes.length) return pickPhotos([], []);
  const ids = scenes.map((s) => s.id);
  const keptIds = scenes.flatMap((s) => (s.kept_photo_id ? [s.kept_photo_id] : []));
  if (!keptIds.length) return pickPhotos([], []);
  const query = () =>
    adminDb()
      .from("photos")
      .select("id, scene_id, s3_key, width, height, created_at, kind")
      .in("scene_id", ids)
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
  const [main, extras] = await Promise.all([query().in("id", keptIds), query().eq("kind", "extra")]);
  if (main.error || extras.error || !main.data || !extras.data) throw new Error("Could not read photos");
  return pickPhotos(
    scenes,
    ([...main.data, ...extras.data] as PhotoRow[]).filter((p) => p.s3_key.startsWith("photos/" + userId + "/" + p.scene_id + "/")),
  );
}

/**
 * True when the saved storybook no longer matches the trip's photos: a different take was kept, or an extra
 * was added or removed after the book was made. The viewer then offers "Update storybook".
 */
export async function bookIsStale(userId: string, diaryId: string): Promise<boolean> {
  const db = adminDb();
  const [{ data: pageRows }, { data: sceneRows }] = await Promise.all([
    db.from("pages").select("content_json").eq("diary_id", diaryId).eq("user_id", userId).eq("kind", "scene"),
    db.from("scenes").select("id, kept_photo_id").eq("diary_id", diaryId).eq("user_id", userId),
  ]);
  if (!pageRows || pageRows.length === 0) return false;
  const saved = new Set<string>();
  for (const { content_json: p } of pageRows as { content_json: StoredPage }[]) {
    if (p.kind !== "scene") continue;
    if (p.photo) saved.add(p.photo.key);
    for (const x of p.extras ?? []) saved.add(x.key);
  }
  if (!sceneRows) return false;
  const { keys: current } = await tripPhotos(userId, sceneRows);
  return current.size !== saved.size || [...current].some((k) => !saved.has(k));
}

/** Builds and saves the storybook pages for one of the user's diaries. Never fails on AI problems. */
export async function assembleBook(userId: string, diaryId: string, canUseAi: boolean): Promise<AssembleResult | { error: string }> {
  const db = adminDb();
  const { data: diary } = await db
    .from("diaries")
    .select("id, title, style, place_name, cover_quote")
    .eq("id", diaryId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!diary) return { error: "not_found" };
  const d = diary as DiaryRow;

  const { data: sceneData } = await db
    .from("scenes")
    .select("id, kept_photo_id, order_index, landmark_name, landmark_lat, landmark_lng, scene_title, story_beat, dialogue, status")
    .eq("diary_id", d.id)
    .eq("user_id", userId)
    .order("order_index");
  const scenes = (sceneData ?? []) as SceneRow[];
  if (scenes.length === 0) return { error: "no_scenes" };

  const selection = await tripPhotos(userId, scenes).catch(() => null);
  if (!selection) return { error: "db_error" };
  const { kept, extras } = selection;
  if (kept.size === 0) return { error: "no_photos" };

  const [{ captions, source, cost }, refs, extraRefs] = await Promise.all([
    writeCaptions(d, scenes, canUseAi),
    Promise.all(scenes.map((s) => photoRef(kept.get(s.id)))),
    Promise.all(scenes.map(async (s) => (await Promise.all((extras.get(s.id) ?? []).map(photoRef))).filter((r): r is PhotoRef => r !== null))),
  ]);

  const cover = refs.find(Boolean) ?? null;
  const pages: StoredPage[] = [{ kind: "cover", title: d.title, quote: captions.cover_quote, place: d.place_name, photo: cover }];
  const located = scenes.filter((s) => s.landmark_lat != null && s.landmark_lng != null);
  if (located.length >= 2) {
    pages.push({ kind: "map", points: located.map((s) => [s.landmark_lng!, s.landmark_lat!]), names: located.map((s) => s.landmark_name) });
  }
  const acts = actStarts(scenes.length);
  const rotation: SceneLayout[] = ["framed", "bubble", "full"];
  scenes.forEach((s, i) => {
    const act = acts.indexOf(i);
    if (act >= 0 && acts.length > 1) pages.push({ kind: "chapter", act: act + 1, heading: ACT_HEADINGS[d.style][act]! });
    let layout = rotation[i % rotation.length]!;
    if (layout === "bubble" && !s.dialogue) layout = "framed";
    pages.push({
      kind: "scene",
      layout,
      scene: i + 1,
      landmark: s.landmark_name,
      title: sceneTitle(s.scene_title, s.landmark_name),
      caption: ownCaption(captions.captions[i] ?? "", s),
      dialogue: s.dialogue,
      photo: refs[i] ?? null,
      extras: extraRefs[i] ?? [],
    });
  });
  pages.push({ kind: "end", line: captions.end_line, place: d.place_name, scenes: scenes.length });

  const { data: saved, error } = await db.rpc("save_storybook", { p_owner: userId, p_trip: d.id, p_pages: pages, p_cover: cover?.key ?? null });
  if (error || !saved) return { error: "db_error" };
  return { pages: pages.length, source, costEstimate: cost };
}

async function viewPhoto(p: PhotoRef | null) {
  if (!p) return null;
  return { url: await presignView(p.small ? smallKey(p.key) : p.key), width: p.width, height: p.height };
}

/** Loads a saved storybook with short-lived photo and art links. The caller has already checked access. */
/** forOwner: also list every scene as generated, for the owner's book editor (never on share links). */
export async function loadBook(diaryId: string, mapSrc: string | null, forOwner = false): Promise<Book | null> {
  const db = adminDb();
  const [{ data: diary }, { data: rows }, { data: sceneRows }, art] = await Promise.all([
    db.from("diaries").select("title, style, place_name, user_id, book_edits, preferences").eq("id", diaryId).maybeSingle(),
    db.from("pages").select("content_json").eq("diary_id", diaryId).order("order_index"),
    db.from("scenes").select("id, user_id, kept_photo_id, order_index, landmark_lat, landmark_lng, story_beat").eq("diary_id", diaryId).order("order_index"),
    bookArt(diaryId).catch(() => ({ cover: null, page: null, stickers: {} as Record<string, string> })),
  ]);
  if (!diary || !rows || rows.length === 0) return null;
  if (!sceneRows) return null;
  // Even old saved pages must only sign keys still selected by the owner.
  const userId = (diary as { user_id: string }).user_id;
  const { keys, kept } = await tripPhotos(userId, sceneRows);
  const chosen = new Map(sceneRows.map((s) => [s.order_index + 1, kept.get(s.id)]));
  const first = sceneRows.map((s) => kept.get(s.id)).find(Boolean);
  // Keep shared pages current on a change of take, even before the owner next opens the book.
  async function selected(ref: PhotoRef | null, row: PhotoRow | undefined) {
    if (!row) return null;
    return viewPhoto(ref?.key === row.s3_key ? ref : await photoRef(row));
  }
  const visible = (ref: PhotoRef | null) => viewPhoto(ref && keys.has(ref.key) ? ref : null);
  const geo = new Map(
    ((sceneRows ?? []) as { order_index: number; landmark_lat: number | null; landmark_lng: number | null }[]).map((s) => [
      s.order_index + 1,
      s.landmark_lat != null && s.landmark_lng != null ? ([s.landmark_lat, s.landmark_lng] as [number, number]) : null,
    ]),
  );
  const beats = new Map(sceneRows.map((s) => [s.order_index + 1, s.story_beat as string | null]));
  const pages: BookPage[] = await Promise.all(
    (rows as { content_json: StoredPage }[]).map(async ({ content_json: p }): Promise<BookPage> => {
      if (p.kind === "cover") return { ...p, photo: await selected(p.photo, first) };
      if (p.kind === "scene")
        return {
          ...p,
          caption: ownCaption(p.caption, { story_beat: beats.get(p.scene) ?? null, dialogue: p.dialogue }),
          photo: await selected(p.photo, chosen.get(p.scene)),
          extras: (await Promise.all((p.extras ?? []).map(visible))).filter((x): x is NonNullable<typeof x> => x !== null),
          sticker: art.stickers[stickerKey(p.landmark)] ?? null,
          geo: geo.get(p.scene) ?? null,
        };
      return p.kind === "chapter" ? { ...p, photo: null } : p;
    }),
  );
  const dd = diary as { title: string; style: StoryStyle; place_name: string; book_edits: unknown; preferences: unknown };
  // Roles only (never names) so a shared book or trailer can say "Starring the Detective and the Lookout".
  const roles = (dd.preferences as { cast?: { role?: unknown }[] } | null)?.cast
    ?.map((c) => c.role)
    .filter((r): r is string => typeof r === "string" && (ROLES as readonly string[]).includes(r));
  // The owner's edits go over the generated pages every time, so re-making the book never loses them.
  const edits = readEdits(dd.book_edits);
  const sceneOf = (n: number) => pages.find((p) => p.kind === "scene" && p.scene === n);
  const edited = applyEdits(pages, edits, (n) => {
    const p = sceneOf(n);
    return p?.kind === "scene" ? swapMain(p.photo, p.extras, edits.scenes?.[String(n)]?.main).photo : null;
  });
  const editable = forOwner
    ? pages.flatMap((p) => (p.kind === "scene" ? [{ scene: p.scene, landmark: p.landmark, caption: p.caption, dialogue: p.dialogue, photo: p.photo, extras: p.extras ?? [] }] : []))
    : undefined;
  return {
    title: edits.title || dd.title,
    style: dd.style,
    place: dd.place_name,
    pages: illustrate(edited),
    mapSrc,
    art: { cover: art.cover, page: art.page },
    ...(edits.design ? { design: edits.design } : {}),
    ...(editable ? { editable } : {}),
    ...(roles?.length ? { cast: roles } : {}),
  };
}
