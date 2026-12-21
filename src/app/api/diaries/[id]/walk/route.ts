import { z } from "zod";
import { getServerUser } from "@/server/auth";
import { adminDb } from "@/server/db";
import { fail, ok } from "@/server/http";
import { preferenceSchema, savedWalkSchema, scoutSchema, selectedStops } from "@/lib/planner";
import { readStory, withStory } from "@/lib/story-options";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ walk: savedWalkSchema, preferences: preferenceSchema.optional() });

// POST /api/diaries/:id/walk {walk, preferences?} → saves the walk being planned (and the plan) on the owner's trip.
// Only while the script isn't written, and only stops from the trip's own scouted list.
export async function POST(request: Request, ctx: RouteContext<"/api/diaries/[id]/walk">) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Your session ended. Reload the page to carry on.");
  const id = z.uuid().safeParse((await ctx.params).id);
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!id.success || !body.success) return fail(400, "bad_request", "That walk can't be saved.");
  const db = adminDb();
  const { data, error } = await db.from("diaries").select("status, scene_count, scout, preferences").eq("id", id.data).eq("user_id", user.id).maybeSingle();
  if (error) return fail(503, "db_error", "Couldn't save your walk. Try again.");
  if (!data) return fail(404, "not_found", "We couldn't find that trip.");
  const d = data as { status: string; scene_count: number; scout: unknown; preferences: unknown };
  if (d.status !== "draft") return fail(409, "locked", "The script is written, so the walk is set.");
  const pool = scoutSchema.safeParse(d.scout);
  if (!pool.success || !selectedStops(pool.data, body.data.walk.ids, d.scene_count))
    return fail(400, "bad_stops", "Those stops aren't on this trip's list.");
  const known = new Set(pool.data.map((p) => p.id));
  const walk = { ...body.data.walk, skip: body.data.walk.skip.filter((s) => known.has(s)), savedAt: new Date().toISOString() };
  const update: Record<string, unknown> = { walk, updated_at: new Date().toISOString() };
  if (body.data.preferences) update.preferences = withStory(body.data.preferences, readStory(d.preferences));
  const saved = await db.from("diaries").update(update).eq("id", id.data).eq("user_id", user.id).eq("status", "draft");
  if (saved.error) return fail(503, "db_error", "Couldn't save your walk. Try again.");
  return ok({ savedAt: walk.savedAt });
}
