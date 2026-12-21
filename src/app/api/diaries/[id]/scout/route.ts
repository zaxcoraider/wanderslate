import { z } from "zod";
import { getServerUser } from "@/server/auth";
import { adminDb } from "@/server/db";
import { LOCATION_COST_PER_STORY } from "@/server/config";
import { fail, ok } from "@/server/http";
import { checkLimit, recordUsage } from "@/server/limits";
import { locationConfigured, nearbyLandmarks } from "@/server/location";
import { readPlan, savedWalkSchema, scoutSchema } from "@/lib/planner";

export async function POST(_request: Request, ctx: RouteContext<"/api/diaries/[id]/scout">) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Reload to reopen your trip.");
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return fail(400, "bad_request", "Check the trip link.");
  const db = adminDb();
  const { data, error } = await db
    .from("diaries")
    .select("place_lat,place_lng,scout,status,preferences,walk")
    .eq("id", id.data)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) return fail(503, "db_error", "Could not load your walk. Try again.");
  if (!data) return fail(404, "missing", "Trip not found.");
  const d = data as { place_lat: number | null; place_lng: number | null; scout: unknown; status: string; preferences: unknown; walk: unknown };
  const cached = scoutSchema.safeParse(d.scout);
  if (cached.success) return ok({ places: cached.data, walk: savedWalkSchema.safeParse(d.walk).data ?? null });
  if (d.status !== "draft" || d.place_lat == null || d.place_lng == null || !locationConfigured())
    return fail(409, "unavailable", "Choose a suggested location to plan a walk, or use a ready-made script.");
  const limit = await checkLimit(user.id, "scout");
  if (!limit.ok) return fail(429, limit.reason, "Scouting is paused. Use a ready-made script or try tomorrow.");
  try {
    await recordUsage(user.id, "scout", LOCATION_COST_PER_STORY);
    const places = scoutSchema.parse(await nearbyLandmarks([d.place_lng, d.place_lat], readPlan(d.preferences)?.interest));
    if (!places.length) return fail(404, "no_places", "No landmarks nearby. Try a nearby neighbourhood or a ready-made script.");
    const saved = await db.from("diaries").update({ scout: places }).eq("id", id.data).eq("user_id", user.id);
    if (saved.error) throw new Error("scout save failed");
    return ok({ places });
  } catch {
    return fail(502, "scout_error", "Scouting failed. Try again or use a ready-made script.");
  }
}
