import { createHash } from "node:crypto";
import { generateText, Output } from "ai";
import { z } from "zod";
import { readPlan } from "@/lib/planner";
import { readStory } from "@/lib/story-options";
import { sceneTitle } from "@/lib/titles";
import { STORY_STYLES } from "@/lib/schemas";
import { getServerUser } from "@/server/auth";
import { adminDb } from "@/server/db";
import { fail, ok } from "@/server/http";
import { estimateCost, MODEL_ID, storyModel } from "@/server/ai";
import { AI_TIMEOUT_MS, PROMPT_VERSION } from "@/server/config";
import { checkLimit, recordUsage } from "@/server/limits";
import { rewritePrompt, rewriteSchema } from "@/server/prompts/story";

const savedCard = z.object({
  scene_title: z.string(),
  story_beat: z.string().nullable(),
  pose: z.string().nullable(),
  angle: z.string().nullable(),
  expression: z.string().nullable(),
  prop: z.string().nullable(),
  dialogue: z.string().nullable(),
});

export async function POST(request: Request, ctx: RouteContext<"/api/scenes/[id]/rewrite">) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Reload to reopen your trip.");
  const id = z.uuid().safeParse((await ctx.params).id);
  const body = z.object({ restore: z.boolean() }).safeParse(await request.json().catch(() => null));
  if (!id.success || !body.success) return fail(400, "bad_request", "Check the scene and try again.");
  const db = adminDb();
  const { data: scene } = await db
    .from("scenes")
    .select("diary_id, order_index, landmark_name, status, scene_title, story_beat, pose, angle, expression, prop, dialogue, original_card")
    .eq("id", id.data)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!scene) return fail(404, "missing", "Scene not found.");
  const { data: trip } = await db
    .from("diaries")
    .select("style, preferences, title, status")
    .eq("id", scene.diary_id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!trip || trip.status === "assembled" || scene.status !== "todo")
    return fail(409, "locked", "Only unshot scenes can change before the book is made.");
  const original = savedCard.safeParse(scene.original_card).data;
  const current = savedCard.parse(scene);
  let next = original;
  let fallback = false;
  if (body.data.restore) {
    if (!original) return fail(409, "no_original", "The original scene is already in place.");
  } else {
    if (original) return fail(409, "changed", "Restore the original to try again.");
    const { data: scenes, error } = await db
      .from("scenes")
      .select("landmark_name,story_beat")
      .eq("diary_id", scene.diary_id)
      .eq("user_id", user.id)
      .order("order_index");
    if (error || !scenes) return fail(503, "offline", "Could not load this script. Try again.");
    const prompt = rewritePrompt(
      z.enum(STORY_STYLES).parse(trip.style),
      readPlan(trip.preferences),
      trip.title,
      scene.order_index,
      scenes.map((s, i) => i + 1 + ". " + s.landmark_name + " — " + s.story_beat),
      JSON.stringify(current),
      readStory(trip.preferences),
    );
    const hash = createHash("sha256")
      .update(JSON.stringify(["rewrite", PROMPT_VERSION, MODEL_ID, prompt]))
      .digest("hex");
    const { data: cached } = await db.from("ai_cache").select("response_json").eq("hash", hash).maybeSingle();
    next = rewriteSchema.safeParse(cached?.response_json).data;
    if (!next && (await checkLimit(user.id, "story")).ok) {
      try {
        const result = await generateText({
          model: storyModel,
          ...prompt,
          output: Output.object({ schema: rewriteSchema }),
          maxOutputTokens: 450,
          timeout: { totalMs: AI_TIMEOUT_MS },
        });
        await recordUsage(user.id, "story", estimateCost(result.usage));
        next = { ...result.output, scene_title: sceneTitle(result.output.scene_title, scene.landmark_name) };
        await db.from("ai_cache").upsert({ hash, kind: "rewrite", model_id: MODEL_ID, response_json: next }, { onConflict: "hash" });
      } catch {
        /* Use an alternate direction without changing the plot. */
      }
    }
    if (!next) {
      fallback = true;
      next = {
        ...current,
        scene_title: "A second look",
        pose: "Turn toward the landmark and point out one small detail.",
        angle: "Shoot from the side at shoulder height. Keep the whole landmark in view.",
        dialogue: "Wait. Did you see that?",
        prop: "None",
        expression: "Curious",
      };
    }
  }
  let update = db
    .from("scenes")
    .update({ ...next, original_card: body.data.restore ? null : current })
    .eq("id", id.data)
    .eq("user_id", user.id)
    .eq("status", "todo");
  update = body.data.restore ? update.not("original_card", "is", null) : update.is("original_card", null);
  const { data, error } = await update.select("id").maybeSingle();
  if (error || !data) return fail(409, "changed", "Could not save that scene. Reload your storyboard.");
  return ok({ fallback });
}
