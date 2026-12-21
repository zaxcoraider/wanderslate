import { estimate, type Preferences } from "@/lib/planner";
import { sceneTitle } from "@/lib/titles";
import "server-only";
import { CONCEPTS, type StoryOptions } from "@/lib/story-options";

import { createHash } from "node:crypto";
import { generateText, Output, streamText } from "ai";
import type { StoryStyle } from "@/lib/schemas";
import { templateScenes } from "@/lib/template-script";
import { aiResting, estimateCost, MODEL_ID, noteAiFailure, noteAiSuccess, storyModel } from "./ai";
import { AI_STORY_TOTAL_MS, AI_TIMEOUT_MS, PROMPT_VERSION } from "./config";
import { adminDb } from "./db";
import { locationConfigured, nearbyLandmarks, walkingOrder, type LngLat, type Place } from "./location";
import { pickPrompt, pickSchema, sceneSchema, writePrompt, type AiScene } from "./prompts/story";

// The story pipeline (architecture.md section 6):
// place → nearby real landmarks → AI picks N → walking order → AI writes N shot cards (streamed)
// Every step has a fallback, so the user always gets a storyboard.

export type StoryScene = {
  order_index: number;
  landmark_name: string;
  landmark_lat: number | null;
  landmark_lng: number | null;
  place_id: string | null;
  scene_title: string;
  story_beat: string;
  pose: string;
  angle: string;
  expression: string | null;
  prop: string;
  dialogue: string;
};

export type StoryEvent =
  | { type: "status"; message: string }
  | { type: "meta"; title: string; logline: string; source: "ai" | "cache" | "template"; walk?: { distanceM?: number; durationS?: number } }
  | { type: "scene"; scene: StoryScene }
  | { type: "notice"; message: string };

export type StoryResult = {
  title: string;
  logline: string;
  scenes: StoryScene[];
  source: "ai" | "cache" | "template";
  costEstimate: number;
  walk?: { distanceM?: number; durationS?: number };
  /** Why a ready-made script was used (shown to the traveller, never printed in the book). */
  notice?: string;
};

type StoryInput = { plan?: Preferences | null; story?: StoryOptions; locked?: boolean; style: StoryStyle; count: number; placeName: string; center: LngLat | null };

type Cached = { title: string; logline: string; scenes: StoryScene[]; walk?: { distanceM?: number; durationS?: number } };

function cacheKey(input: StoryInput, candidates: Place[]) {
  const ids = candidates.map((c) => c.id);
  const { style, count, placeName, plan, locked, story = {} } = input;
  const cast = plan?.cast.map((c) => c.role);
  const choices = [story.concept ?? "", story.tone ?? "", story.intensity ?? "", story.occasion ?? ""];
  return createHash("sha256")
    .update(JSON.stringify([PROMPT_VERSION, MODEL_ID, style, count, placeName, plan?.mode, cast, plan?.interest, !!locked, locked ? ids : ids.sort(), choices]))
    .digest("hex");
}

async function readCache(hash: string): Promise<Cached | null> {
  const { data } = await adminDb().from("ai_cache").select("response_json").eq("hash", hash).maybeSingle();
  return (data as { response_json: Cached } | null)?.response_json ?? null;
}

async function writeCache(hash: string, value: Cached) {
  await adminDb().from("ai_cache").upsert({ hash, kind: "story", response_json: value, model_id: MODEL_ID }, { onConflict: "hash" });
}

const cap = (t: string) => (t ? t[0]!.toUpperCase() + t.slice(1) : t);

function toScene(
  i: number,
  place: Place | undefined,
  fields: Omit<StoryScene, "order_index" | "landmark_name" | "landmark_lat" | "landmark_lng" | "place_id">,
  fallbackName: string,
): StoryScene {
  return {
    order_index: i,
    landmark_name: place?.name ?? fallbackName,
    landmark_lng: place?.position[0] ?? null,
    landmark_lat: place?.position[1] ?? null,
    place_id: place?.id ?? null,
    scene_title: cap(sceneTitle(fields.scene_title, place?.name ?? fallbackName)),
    story_beat: cap(fields.story_beat),
    pose: cap(fields.pose),
    angle: cap(fields.angle),
    expression: fields.expression ? cap(fields.expression) : null,
    prop: cap(fields.prop),
    dialogue: cap(fields.dialogue),
  };
}

function templateStory(input: StoryInput, places: Place[], why: string): StoryResult {
  const names = places.length >= input.count ? places.map((p) => p.name) : undefined;
  const scenes = templateScenes(input.style, input.count, names, { concept: input.story?.concept, occasion: input.story?.occasion }).map((t, i) =>
    toScene(
      i,
      names ? places[i] : undefined,
      { scene_title: t.scene_title, story_beat: t.story_beat, pose: t.pose, angle: t.angle, expression: null, prop: t.prop, dialogue: t.dialogue },
      t.landmark_name,
    ),
  );
  // A real title and tagline from the chosen story idea; the reason for the ready-made script is a notice.
  const idea = CONCEPTS[input.style].find((c) => c.id === input.story?.concept) ?? CONCEPTS[input.style][0]!;
  const ideaName = idea.name.replace(/(^|\s)\S/g, (m) => m.toUpperCase());
  return { title: `${ideaName}: ${input.placeName}`.slice(0, 120), logline: idea.premise, scenes, source: "template", costEstimate: 0, notice: why };
}

/**
 * Runs the pipeline, calling `emit` for each event (so the route can stream it), and
 * returns the final storyboard. Never throws for AI or map failures: it falls back.
 */
export async function writeStory(
  input: StoryInput,
  emit: (e: StoryEvent) => void,
  options: { canUseAi: boolean; candidates?: Place[]; readyMade?: boolean },
): Promise<StoryResult> {
  // 1. Real landmarks around the place (tests may pass a fixed list).
  let candidates: Place[] = options.candidates ?? [];
  if (!options.candidates && input.center && locationConfigured()) {
    emit({ type: "status", message: `Scouting real locations in ${input.placeName}…` });
    try {
      candidates = await nearbyLandmarks(input.center);
    } catch (err) {
      console.error("story: nearby search failed", err);
    }
  }
  if (candidates.length < input.count) {
    const result = templateStory(
      input,
      candidates,
      candidates.length === 0
        ? "We couldn't find landmarks for this place, so here is a ready-made script that works anywhere."
        : `We found only ${candidates.length} landmarks nearby, so here is a ready-made script. Pick a bigger area or fewer scenes for a custom one.`,
    );
    return emitAll(result, emit);
  }

  // 2. Cached script for exactly these landmarks? (Skipped when the user asked for a ready-made script.)
  const hash = cacheKey(input, candidates);
  const cached = options.readyMade ? null : await readCache(hash).catch(() => null);
  if (cached) {
    return emitAll({ ...cached, source: "cache", costEstimate: 0 }, emit);
  }

  const resting = !options.readyMade && options.canUseAi && aiResting();
  if (!options.canUseAi || options.readyMade || resting) {
    const best = input.locked ? candidates : byLandmarkness(candidates).slice(0, input.count);
    const ordered = input.locked ? { places: best } : await walkingOrder(best).catch(() => ({ places: best }));
    const why = options.readyMade
      ? `A ready-made script across ${input.count} real places in ${input.placeName}, in walking order.`
      : resting
        ? "The AI script writer is having trouble right now, so here is a ready-made script with real places. You can rewrite scenes later."
        : "AI scripts are paused or you've reached today's limit, so here is a ready-made script with real places.";
    return emitAll(templateStory(input, ordered.places, why), emit);
  }

  let cost = 0;
  // 3. The AI picks the best places for this style.
  emit({ type: "status", message: "Choosing your locations…" });
  const ids = candidates.map((_, i) => `c${i}`);
  let title = "";
  let logline = "";
  let picked: Place[] = input.locked ? candidates : byLandmarkness(candidates).slice(0, input.count);
  const p = pickPrompt(input.style, input.placeName, candidates, input.count, input.story);
  for (let attempt = 1; attempt <= 2 && !title; attempt++) {
    try {
      const res = await generateText({
        model: storyModel,
        instructions:
          p.instructions +
          (input.locked ? " Keep all of these stops. They are already in the chosen order." : "") +
          (input.plan ? " Traveller mode: " + input.plan.mode + ". Interest: " + input.plan.interest + "." : ""),
        prompt: p.prompt,
        output: Output.object({ schema: pickSchema(ids, input.count) }),
        temperature: attempt === 1 ? 0.6 : 0.3,
        maxOutputTokens: 400,
        timeout: { totalMs: AI_TIMEOUT_MS },
      });
      cost += estimateCost(res.usage);
      const unique = [...new Set(res.output.picks)];
      if (unique.length !== input.count) throw new Error("duplicate picks");
      if (!input.locked) picked = unique.map((id) => candidates[Number(id.slice(1))]!);
      title = res.output.title;
      logline = res.output.logline;
      noteAiSuccess();
    } catch (err) {
      console.error(`story: pick attempt ${attempt} failed`, err instanceof Error ? err.message : err);
      noteAiFailure(err);
      if (aiResting()) break; // the service is down: don't wait for a second timeout
    }
  }

  // 4. Walking order.
  emit({ type: "status", message: "Planning the walking route…" });
  let ordered: Place[] = picked;
  let walk: { distanceM?: number; durationS?: number } | undefined;
  if (input.locked) {
    const e = estimate(picked);
    walk = { distanceM: e.metres, durationS: e.walk * 60 };
  } else
    try {
      const r = await walkingOrder(picked);
      ordered = r.places;
      walk = { distanceM: r.distanceM, durationS: r.durationS };
    } catch (err) {
      console.error("story: route failed", err);
    }

  if (!title) {
    return emitAll(templateStory(input, ordered, "The script writer was too slow, so here is a ready-made script with real places."), emit);
  }
  emit({ type: "meta", title, logline, source: "ai", walk });

  // 5. The AI writes one shot card per place, streamed card by card.
  emit({ type: "status", message: "Writing your script…" });
  const scenes: StoryScene[] = [];
  try {
    const w = writePrompt(input.style, input.placeName, title, logline, ordered, input.plan, input.story);
    // One JSON object per line streams card by card (structured output arrives all at once on Bedrock).
    const result = streamText({
      model: storyModel,
      instructions: w.instructions,
      prompt: w.prompt,
      temperature: 0.8,
      maxOutputTokens: 260 * input.count + 200,
      timeout: { firstChunkMs: AI_TIMEOUT_MS, totalMs: AI_STORY_TOTAL_MS },
    });
    let buffer = "";
    const handleLine = (line: string) => {
      const i = scenes.length;
      if (i >= ordered.length) return;
      const card = parseCardLine(line);
      if (!card) return;
      // Each card belongs to the place at its position (not its landmark_id), so one mislabelled card
      // can't throw away the rest of the script, and the model can't move scenes to other places.
      const scene = toScene(
        i,
        ordered[i],
        {
          scene_title: card.scene_title,
          story_beat: card.story_beat,
          pose: card.pose,
          angle: card.angle,
          expression: card.expression,
          prop: card.prop,
          dialogue: card.dialogue,
        },
        `Spot ${i + 1}`,
      );
      scenes.push(scene);
      emit({ type: "scene", scene });
    };
    for await (const delta of result.textStream) {
      buffer += delta;
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      lines.forEach(handleLine);
    }
    handleLine(buffer);
    cost += estimateCost(await Promise.resolve(result.usage).catch(() => undefined));
  } catch (err) {
    console.error("story: write failed", err);
  }

  // 6. Fill any scenes the AI didn't finish with ready-made beats, so the board is always complete.
  if (scenes.length < ordered.length) {
    const fill = templateScenes(
      input.style,
      input.count,
      ordered.map((p) => p.name),
    );
    emit({ type: "notice", message: "The script writer stopped early, so the last scenes use a ready-made script." });
    for (let i = scenes.length; i < ordered.length; i++) {
      const t = fill[i]!;
      const scene = toScene(
        i,
        ordered[i],
        { scene_title: t.scene_title, story_beat: t.story_beat, pose: t.pose, angle: t.angle, expression: null, prop: t.prop, dialogue: t.dialogue },
        t.landmark_name,
      );
      scenes.push(scene);
      emit({ type: "scene", scene });
    }
    return { title, logline, scenes, source: "ai", costEstimate: cost, walk };
  }

  await writeCache(hash, { title, logline, scenes, walk }).catch((err) => console.error("story: cache write failed", err));
  return { title, logline, scenes, source: "ai", costEstimate: cost, walk };
}

/** Parses one streamed line into a validated card, or null (code fences, prose and bad JSON are skipped). */
function parseCardLine(line: string): AiScene | null {
  const t = line.trim().replace(/,$/, "");
  if (!t.startsWith("{")) return null;
  try {
    const parsed = sceneSchema.safeParse(JSON.parse(t));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Real monuments and museums first, shops and unclear names last (for fallbacks without the AI). */
const CATEGORY_RANK: Record<string, number> = {
  historical_monument: 0,
  "landmark-attraction": 1,
  history_museum: 2,
  art_museum: 2,
  museum: 3,
  "park-recreation_area": 4,
  tourist_attraction: 5,
};
function byLandmarkness(places: Place[]): Place[] {
  return [...places].sort((a, b) => (CATEGORY_RANK[a.category ?? ""] ?? 9) - (CATEGORY_RANK[b.category ?? ""] ?? 9));
}

function emitAll(result: StoryResult, emit: (e: StoryEvent) => void): StoryResult {
  emit({ type: "meta", title: result.title, logline: result.logline, source: result.source, walk: result.walk });
  if (result.notice) emit({ type: "notice", message: result.notice });
  for (const scene of result.scenes) emit({ type: "scene", scene });
  return result;
}
