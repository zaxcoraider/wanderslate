import { z } from "zod";
import { readStory, withStory } from "@/lib/story-options";
import { preferenceSchema, readPlan, scoutSchema, selectedStops } from "@/lib/planner";
import type { StoryStyle } from "@/lib/schemas";
import { getServerUser } from "@/server/auth";
import { adminDb } from "@/server/db";
import { LOCATION_COST_PER_STORY } from "@/server/config";
import { fail } from "@/server/http";
import { checkLimit, recordUsage, claimDiary, releaseDiary } from "@/server/limits";
import { writeStory, type StoryEvent } from "@/server/story";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type DiaryForStory = {
  id: string;
  preferences: unknown;
  scout: unknown;
  style: StoryStyle;
  scene_count: number;
  place_name: string;
  place_lat: number | null;
  place_lng: number | null;
};

// POST /api/diaries/:id/story → streams NDJSON events while the script is written, then saves it.
// Body {"readyMade": true} skips the AI (ready-made beats on real landmarks).
// Signed in → owns the diary → no script yet → within limits (else ready-made script).
// A reviewed walk reuses verified stops. New landmark searches have their own daily quota.
export async function POST(request: Request, ctx: RouteContext<"/api/diaries/[id]/story">) {
  const body = z
    .object({
      preferences: preferenceSchema.optional(),
      readyMade: z.boolean().default(false),
      order: z.array(z.string().min(1).max(1024)).min(4).max(8).optional(),
    })
    .safeParse(request.body ? await request.json().catch(() => null) : {});
  if (!body.success) return fail(400, "bad_request", "Check the stops in your walk.");
  const { readyMade, order } = body.data;
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Your session ended. Reload the page to carry on.");
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return fail(400, "bad_request", "That trip link isn't right.");

  const db = adminDb();
  const { data: diary, error } = await db
    .from("diaries")
    .select("id, style, scene_count, place_name, place_lat, place_lng, preferences, scout")
    .eq("id", id.data)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) return fail(500, "db_error", "We couldn't load that trip. Try again.");
  if (!diary) return fail(404, "not_found", "We couldn't find that trip.");
  const d = diary as DiaryForStory;

  const { count, error: sceneError } = await db.from("scenes").select("id", { count: "exact", head: true }).eq("diary_id", d.id).eq("user_id", user.id);
  if (sceneError) return fail(503, "db_error", "Could not check the script. Try again.");
  if ((count ?? 0) > 0) return fail(409, "already_written", "This trip already has a script.");
  // One script at a time per trip: a second tab or a double tap waits instead of paying for the same script.
  if (!(await claimDiary(d.id, user.id)))
    return fail(409, "busy", "Your script is already being written, maybe in another tab. Reload in a moment to see it.");

  const plan = body.data.preferences ?? readPlan(d.preferences);
  const pool = scoutSchema.safeParse(d.scout).data ?? [];
  const chosen = order ? selectedStops(pool, order, d.scene_count) : null;
  if (order && !chosen) {
    await releaseDiary(d.id, user.id);
    return fail(409, "bad_route", "Those stops changed. Reload the walk and choose again.");
  }
  const limit = await checkLimit(user.id, "story");
  const mapsAllowed = !chosen && d.place_lat != null && d.place_lng != null && (await checkLimit(user.id, "scout")).ok;
  if (mapsAllowed) {
    try {
      await recordUsage(user.id, "scout", LOCATION_COST_PER_STORY);
    } catch {
      await releaseDiary(d.id, user.id);
      return fail(503, "usage_error", "Could not start scouting. Try again.");
    }
  }
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (e: StoryEvent | { type: "done" } | { type: "error"; message: string }) => {
        try {
          controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
        } catch {
          // The browser went away; keep going so the script is still saved.
        }
      };
      if (!limit.ok && !readyMade) send({ type: "notice", message: limit.message });

      try {
        const center = mapsAllowed && d.place_lat != null && d.place_lng != null ? ([d.place_lng, d.place_lat] as [number, number]) : null;
        const result = await writeStory({ plan, story: readStory(d.preferences), locked: !!chosen, style: d.style, count: d.scene_count, placeName: d.place_name, center }, send, {
          canUseAi: limit.ok,
          readyMade,
          candidates: chosen ?? undefined,
        });

        const rows = result.scenes.map((s) => ({ ...s, diary_id: d.id, user_id: user.id }));
        const ins = await db.from("scenes").insert(rows);
        if (ins.error) {
          send({
            type: "error",
            message:
              ins.error.code === "23505" ? "This trip already has a script. Refresh the page." : "We wrote the script but couldn't save it. Try again.",
          });
          return;
        }
        const { error: saveError } = await db
          .from("diaries")
          .update({
            // Keep the story choices next to the (possibly edited) walk plan.
            preferences: withStory(plan, readStory(d.preferences)),
            title: result.title.slice(0, 120),
            cover_quote: result.logline.slice(0, 300),
            status: "shooting",
            updated_at: new Date().toISOString(),
          })
          .eq("id", d.id)
          .eq("user_id", user.id);
        if (result.source === "ai")
          await recordUsage(user.id, "story", result.costEstimate).catch(() => console.warn("Story usage could not be recorded"));
        if (saveError) {
          send({ type: "error", message: "The scenes were saved, but the title could not be updated. Reload your trip." });
          return;
        }
        send({ type: "done" });
      } catch (err) {
        console.error("story route failed", err);
        send({ type: "error", message: "The script didn't finish. Try again, or use a ready-made script." });
      } finally {
        await releaseDiary(d.id, user.id).catch(() => undefined);
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" },
  });
}
