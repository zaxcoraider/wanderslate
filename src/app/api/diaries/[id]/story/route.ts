import { z } from "zod";
import type { StoryStyle } from "@/lib/schemas";
import { getServerUser } from "@/server/auth";
import { adminDb } from "@/server/db";
import { LOCATION_COST_PER_STORY } from "@/server/config";
import { fail } from "@/server/http";
import { checkLimit, recordUsage } from "@/server/limits";
import { writeStory, type StoryEvent } from "@/server/story";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type DiaryForStory = {
  id: string;
  style: StoryStyle;
  scene_count: number;
  place_name: string;
  place_lat: number | null;
  place_lng: number | null;
};

// POST /api/diaries/:id/story → streams NDJSON events while the script is written, then saves it.
// Body {"readyMade": true} skips the AI (ready-made beats on real landmarks).
// Signed in → owns the diary → no script yet → within limits (else ready-made script).
// Amazon Location is used while within limits or when only the manual switch is off; after the shared
// monthly cap or the user's daily limit, the script uses numbered spots so nothing paid is called.
export async function POST(request: Request, ctx: RouteContext<"/api/diaries/[id]/story">) {
  const readyMade = ((await request.json().catch(() => null)) as { readyMade?: unknown } | null)?.readyMade === true;
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Your session ended. Reload the page to carry on.");
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return fail(400, "bad_request", "That trip link isn't right.");

  const db = adminDb();
  const { data: diary, error } = await db
    .from("diaries")
    .select("id, style, scene_count, place_name, place_lat, place_lng")
    .eq("id", id.data)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) return fail(500, "db_error", "We couldn't load that trip. Try again.");
  if (!diary) return fail(404, "not_found", "We couldn't find that trip.");
  const d = diary as DiaryForStory;

  const { count } = await db.from("scenes").select("id", { count: "exact", head: true }).eq("diary_id", d.id).eq("user_id", user.id);
  if ((count ?? 0) > 0) return fail(409, "already_written", "This trip already has a script.");

  const limit = await checkLimit(user.id, "story");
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
        const mapsAllowed = limit.ok || limit.reason === "ai_paused";
        const center = mapsAllowed && d.place_lat != null && d.place_lng != null ? ([d.place_lng, d.place_lat] as [number, number]) : null;
        const result = await writeStory(
          { style: d.style, count: d.scene_count, placeName: d.place_name, center },
          send,
          { canUseAi: limit.ok, readyMade },
        );

        const rows = result.scenes.map((s) => ({ ...s, diary_id: d.id, user_id: user.id }));
        const ins = await db.from("scenes").insert(rows);
        if (ins.error) {
          send({ type: "error", message: ins.error.code === "23505" ? "This trip already has a script. Refresh the page." : "We wrote the script but couldn't save it. Try again." });
          return;
        }
        await db
          .from("diaries")
          .update({ title: result.title.slice(0, 120), cover_quote: result.logline.slice(0, 300), status: "shooting", updated_at: new Date().toISOString() })
          .eq("id", d.id)
          .eq("user_id", user.id);
        // Count every script that called paid services: AI tokens and/or the landmark search.
        if (result.source === "ai" || center) {
          await recordUsage(user.id, "story", (result.source === "ai" ? result.costEstimate : 0) + (center ? LOCATION_COST_PER_STORY : 0));
        }
        send({ type: "done" });
      } catch (err) {
        console.error("story route failed", err);
        send({ type: "error", message: "The script didn't finish. Try again, or use a ready-made script." });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" },
  });
}
