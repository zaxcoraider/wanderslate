import "server-only";

import { createHash } from "node:crypto";
import { generateText, Output } from "ai";
import type { StoryStyle } from "@/lib/schemas";
import { estimateCost, storyModel } from "./ai";
import { AI_TIMEOUT_MS, ART_API_URL, ART_MAX_ATTEMPTS, ART_MODEL_ID, ART_MONTHLY_CAP_USD, ART_PROMPT_VERSION, ART_TIMEOUT_MS } from "./config";
import { adminDb } from "./db";
import { stickerCutout, toJpeg } from "./image";
import { checkLimit, recordUsage } from "./limits";
import { artCheckPrompt, artCheckSchema, artPasses, cityOf, coverPrompt, pagePrompt, stickerPrompt } from "./prompts/art";
import { presignView, putObject, readObject } from "./storage";

// AI page art for storybooks: a cover frame and a page frame per city and style, and one sticker
// per landmark and style. Made once through the dgrid.ai gateway, checked by Nova, stored in S3
// and reused by every trip that needs the same picture. Only text prompts leave AWS.

export type ArtKind = "cover" | "page" | "sticker";
type ArtItem = { key: string; kind: ArtKind; subject: string; prompt: string; aspect: "2:3" | "1:1" };
type ArtRow = { key: string; kind: ArtKind; status: "working" | "ready" | "failed"; s3_key: string | null; attempts: number; updated_at: string };

/** Counted for a picture whose reply does not say what it used (above the usual $0.01–0.03). */
const COST_PER_IMAGE = 0.045;
/** A "working" row older than this is treated as abandoned. */
const STALE_MS = 90_000;
const WIDTH: Record<ArtKind, number> = { cover: 900, page: 900, sticker: 480 };

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** The pictures one trip needs, in the order they're made (cover before page: the page copies its look). */
export function artItems(style: StoryStyle, place: string, landmarks: string[]): ArtItem[] {
  const city = cityOf(place);
  const base = `${ART_PROMPT_VERSION}:${style}:${norm(city)}`;
  const items: ArtItem[] = [
    { key: `${base}:cover`, kind: "cover", subject: city, prompt: coverPrompt(style, place), aspect: "2:3" },
    { key: `${base}:page`, kind: "page", subject: city, prompt: pagePrompt(style, place), aspect: "2:3" },
  ];
  const seen = new Set<string>();
  for (const l of landmarks) {
    const n = norm(l);
    if (!n || seen.has(n)) continue;
    seen.add(n);
    items.push({ key: `${base}:sticker:${n}`, kind: "sticker", subject: l, prompt: stickerPrompt(style, l, place), aspect: "1:1" });
  }
  return items;
}

/** Frames are JPEG; stickers are transparent PNG cut-outs. */
const s3KeyFor = (key: string, kind: ArtKind) => `art/${createHash("sha256").update(key).digest("hex").slice(0, 32)}.${kind === "sticker" ? "png" : "jpg"}`;

async function rowsFor(keys: string[]): Promise<Map<string, ArtRow>> {
  const { data } = await adminDb().from("art_assets").select("key, kind, status, s3_key, attempts, updated_at").in("key", keys);
  return new Map(((data ?? []) as ArtRow[]).map((r) => [r.key, r]));
}

// ── dgrid.ai gateway ─────────────────────────────────────────────────────
type ImageReply = {
  data?: { b64_json?: string; url?: string }[];
  usage?: { output_tokens?: number; input_tokens_details?: { image_tokens?: number; text_tokens?: number } };
};
const SIZE = { "2:3": "1024x1536", "1:1": "1024x1024" };

/** List price in USD per million tokens: picture out $30, reference picture in $8, words in $5. */
export function imageCost(usage: ImageReply["usage"]): number {
  if (!usage?.output_tokens) return COST_PER_IMAGE;
  const input = usage.input_tokens_details;
  return (usage.output_tokens * 30 + (input?.image_tokens ?? 0) * 8 + (input?.text_tokens ?? 0) * 5) / 1e6;
}

/** One picture, with what it cost. With a reference (our own cover art) the new one copies its look. */
export async function generateImage(prompt: string, aspect: "2:3" | "1:1", reference: Uint8Array | null): Promise<{ image: Uint8Array; cost: number }> {
  const key = process.env.DGRID_API_KEY;
  if (!key) throw new Error("DGRID_API_KEY is not set");
  const authorization = `Bearer ${key}`;
  const ask = { model: ART_MODEL_ID, prompt, size: SIZE[aspect], quality: "medium" };
  const signal = AbortSignal.timeout(ART_TIMEOUT_MS);
  let res: Response;
  if (reference) {
    const body = new FormData();
    for (const [name, value] of Object.entries(ask)) body.set(name, value);
    body.set("image", new Blob([new Uint8Array(reference)], { type: "image/jpeg" }), "reference.jpg");
    res = await fetch(`${ART_API_URL}/edits`, { method: "POST", headers: { authorization }, body, signal });
  } else {
    res = await fetch(`${ART_API_URL}/generations`, {
      method: "POST",
      headers: { authorization, "content-type": "application/json" },
      body: JSON.stringify(ask),
      signal,
    });
  }
  if (!res.ok) throw new Error(`dgrid ${res.status} ${(await res.text().catch(() => "")).slice(0, 200)}`);
  const json = (await res.json()) as ImageReply;
  const d = json.data?.[0];
  const cost = imageCost(json.usage);
  if (d?.b64_json) return { image: new Uint8Array(Buffer.from(d.b64_json, "base64")), cost };
  if (d?.url?.startsWith("https://")) return { image: new Uint8Array(await (await fetch(d.url, { signal })).arrayBuffer()), cost };
  throw new Error("dgrid returned no image");
}

// ── Nova check ───────────────────────────────────────────────────────────
export async function checkArt(jpeg: Uint8Array, kind: ArtKind, subject: string): Promise<{ pass: boolean; cost: number }> {
  try {
    const res = await generateText({
      model: storyModel,
      messages: [
        {
          role: "user",
          content: [
            { type: "file", mediaType: "image/jpeg", data: jpeg },
            { type: "text", text: artCheckPrompt(kind, subject) },
          ],
        },
      ],
      output: Output.object({ schema: artCheckSchema }),
      temperature: 0,
      maxOutputTokens: 200,
      timeout: { totalMs: AI_TIMEOUT_MS },
    });
    const pass = artPasses(res.output);
    if (!pass) console.warn("art: check failed", kind, subject, JSON.stringify(res.output));
    return { pass, cost: estimateCost(res.usage) };
  } catch (err) {
    // Fail closed: a picture nobody checked is never shown.
    console.error("art: check error", err instanceof Error ? err.message : err);
    return { pass: false, cost: 0 };
  }
}

async function spentThisMonth(): Promise<number> {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await adminDb().from("art_assets").select("cost").gte("updated_at", since);
  if (error) return Infinity;
  return ((data ?? []) as { cost: number | string }[]).reduce((sum, r) => sum + Number(r.cost), 0);
}

export type ArtProgress = {
  total: number;
  ready: number;
  /** Nothing left to do (every picture is ready or has fallen back to the drawn border). */
  done: boolean;
  made?: ArtKind;
  /** Why art stopped early (the book then uses the drawn border). */
  stopped?: "ai_paused" | "daily_limit" | "monthly_cap" | "not_configured";
  message?: string;
};

type DiaryForArt = { style: StoryStyle; place_name: string; landmarks: string[] };

async function diaryForArt(diaryId: string, userId: string | null): Promise<DiaryForArt | null> {
  const db = adminDb();
  let q = db.from("diaries").select("style, place_name").eq("id", diaryId);
  if (userId) q = q.eq("user_id", userId);
  const { data: d } = await q.maybeSingle();
  if (!d) return null;
  const { data: scenes } = await db.from("scenes").select("landmark_name").eq("diary_id", diaryId).order("order_index");
  const dd = d as { style: StoryStyle; place_name: string };
  return { style: dd.style, place_name: dd.place_name, landmarks: ((scenes ?? []) as { landmark_name: string }[]).map((s) => s.landmark_name) };
}

const usable = (r: ArtRow | undefined, now: number) =>
  !r || (r.status === "failed" && r.attempts < ART_MAX_ATTEMPTS) || (r.status === "working" && now - Date.parse(r.updated_at) > STALE_MS && r.attempts < ART_MAX_ATTEMPTS);

/** Makes the next missing picture for one of the user's trips (one per call, to stay inside the request time limit). */
export async function makeNextArt(userId: string, diaryId: string): Promise<ArtProgress | null> {
  const d = await diaryForArt(diaryId, userId);
  if (!d) return null;
  const items = artItems(d.style, d.place_name, d.landmarks);
  const rows = await rowsFor(items.map((i) => i.key));
  const now = Date.now();
  const ready = items.filter((i) => rows.get(i.key)?.status === "ready").length;
  const coverRow = rows.get(items[0]!.key);
  const painting = (r: ArtRow | undefined) => r?.status === "working" && now - Date.parse(r.updated_at) <= STALE_MS;
  // The page copies the cover's look, so it waits until the cover is ready (or has failed for good).
  const coverPending = usable(coverRow, now) || painting(coverRow);
  const next = items.find((i) => usable(rows.get(i.key), now) && !(i.kind === "page" && coverPending));
  const busy = items.some((i) => painting(rows.get(i.key)));
  const progress: ArtProgress = { total: items.length, ready, done: !next && !busy };
  if (!next) return progress;

  if (!process.env.DGRID_API_KEY) return { ...progress, done: true, stopped: "not_configured" };
  const limit = await checkLimit(userId, "art");
  if (!limit.ok) return { ...progress, done: true, stopped: limit.reason, message: limit.message };
  if ((await spentThisMonth()) >= ART_MONTHLY_CAP_USD) {
    return { ...progress, done: true, stopped: "monthly_cap", message: "The art studio is closed for this month. Your storybook uses a drawn border instead." };
  }

  // Claim it, so two tabs don't make the same picture.
  const prev = rows.get(next.key);
  const attempts = (prev?.attempts ?? 0) + 1;
  const db = adminDb();
  await db
    .from("art_assets")
    .upsert({ key: next.key, kind: next.kind, status: "working", attempts, model_id: ART_MODEL_ID, updated_at: new Date().toISOString() }, { onConflict: "key" });

  let cost = 0;
  let status: "ready" | "failed" = "failed";
  const s3Key = s3KeyFor(next.key, next.kind);
  try {
    const reference = next.kind === "page" && coverRow?.status === "ready" && coverRow.s3_key ? await readObject(coverRow.s3_key).catch(() => null) : null;
    const { image: raw, cost: paid } = await generateImage(next.prompt, next.aspect, reference);
    cost += paid;
    const preview = toJpeg(raw, 512, 78);
    const check = await checkArt(preview.jpeg, next.kind, next.subject);
    cost += check.cost;
    if (check.pass) {
      if (next.kind === "sticker") await putObject(s3Key, stickerCutout(raw, WIDTH.sticker), "image/png");
      else await putObject(s3Key, toJpeg(raw, WIDTH[next.kind]).jpeg, "image/jpeg");
      status = "ready";
    }
  } catch (err) {
    console.error("art: make failed", next.kind, next.subject, err instanceof Error ? err.message : err);
  }
  const { data: before } = await db.from("art_assets").select("cost").eq("key", next.key).maybeSingle();
  await db
    .from("art_assets")
    .update({ status, s3_key: status === "ready" ? s3Key : null, cost: Number((before as { cost?: number } | null)?.cost ?? 0) + cost, updated_at: new Date().toISOString() })
    .eq("key", next.key);
  if (cost > 0) await recordUsage(userId, "art", cost).catch(() => undefined);

  return { total: items.length, ready: ready + (status === "ready" ? 1 : 0), done: false, made: next.kind };
}

export type BookArt = { cover: string | null; page: string | null; stickers: Record<string, string> };

/** Short-lived links to the ready art for a trip (any picture not ready is simply left out). */
export async function bookArt(diaryId: string): Promise<BookArt> {
  const empty: BookArt = { cover: null, page: null, stickers: {} };
  const d = await diaryForArt(diaryId, null);
  if (!d) return empty;
  const items = artItems(d.style, d.place_name, d.landmarks);
  const rows = await rowsFor(items.map((i) => i.key));
  const out: BookArt = { ...empty, stickers: {} };
  await Promise.all(
    items.map(async (i) => {
      const r = rows.get(i.key);
      if (r?.status !== "ready" || !r.s3_key) return;
      const url = await presignView(r.s3_key);
      if (i.kind === "sticker") out.stickers[norm(i.subject)] = url;
      else out[i.kind] = url;
    }),
  );
  return out;
}

export const stickerKey = norm;

/** For the storyboard: how many pictures are ready, without making anything. */
export async function artStatus(userId: string, diaryId: string): Promise<{ total: number; ready: number } | null> {
  const d = await diaryForArt(diaryId, userId);
  if (!d) return null;
  const items = artItems(d.style, d.place_name, d.landmarks);
  const rows = await rowsFor(items.map((i) => i.key));
  return { total: items.length, ready: items.filter((i) => rows.get(i.key)?.status === "ready").length };
}
