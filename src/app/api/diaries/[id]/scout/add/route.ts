import { z } from "zod";
import { getServerUser } from "@/server/auth";
import { adminDb } from "@/server/db";
import { ADD_RADIUS_M, LOCATION_COST_PER_SEARCH } from "@/server/config";
import { fail, ok } from "@/server/http";
import { checkLimit, recordUsage } from "@/server/limits";
import { locationConfigured, metresBetween, searchNear, type LngLat } from "@/server/location";
import { scoutSchema } from "@/lib/planner";

export const dynamic = "force-dynamic";

const body = z.object({ q: z.string().trim().min(2).max(120), placeId: z.string().min(1).max(1024).optional() });

/**
 * POST { q } → up to 5 real places near this trip that match the search.
 * POST { q, placeId } → runs the same search again, so only a place Amazon Location returned can be added,
 * checks it is near the trip, and adds it to this trip's scouted landmarks so a script can use it.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/diaries/[id]/scout/add">) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Reload to reopen your trip.");
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return fail(400, "bad_request", "Check the trip link.");
  const input = body.safeParse(await request.json().catch(() => null));
  if (!input.success) return fail(400, "bad_request", "Type at least two letters to search.");
  const db = adminDb();
  const { data, error } = await db
    .from("diaries")
    .select("place_lat,place_lng,scout,status")
    .eq("id", id.data)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) return fail(503, "db_error", "Could not load your walk. Try again.");
  if (!data) return fail(404, "missing", "Trip not found.");
  const d = data as { place_lat: number | null; place_lng: number | null; scout: unknown; status: string };
  const pool = scoutSchema.safeParse(d.scout);
  if (d.status !== "draft" || !pool.success || d.place_lat == null || d.place_lng == null || !locationConfigured())
    return fail(409, "unavailable", "Landmarks can only be added before the script is written.");
  const center: LngLat = [d.place_lng, d.place_lat];
  const limit = await checkLimit(user.id, "search");
  if (!limit.ok) return fail(429, limit.reason, "Landmark search is paused for today. Pick from the nearby stops instead.");
  try {
    await recordUsage(user.id, "search", LOCATION_COST_PER_SEARCH);
    const { q, placeId } = input.data;
    if (placeId && pool.data.some((p) => p.id === placeId)) return ok({ places: pool.data, added: placeId });
    const found = await searchNear(q, center, ADD_RADIUS_M);
    if (!placeId) return ok({ places: found.map((p) => ({ id: p.id, name: p.name, address: p.address, added: pool.data.some((x) => x.id === p.id) })) });
    if (pool.data.length >= 30) return fail(409, "full", "This walk already has 30 landmarks to choose from.");
    const place = found.find((p) => p.id === placeId);
    if (!place) return fail(404, "no_place", "That place could not be found again. Search once more and pick it.");
    const distance = metresBetween(center, place.position);
    if (distance > ADD_RADIUS_M) return fail(422, "too_far", "That place is too far from this trip to walk to. Choose one closer by.");
    const places = scoutSchema.parse([...pool.data, { ...place, distance }]);
    const saved = await db.from("diaries").update({ scout: places }).eq("id", id.data).eq("user_id", user.id).eq("status", "draft");
    if (saved.error) throw new Error("scout save failed");
    return ok({ places, added: place.id });
  } catch (err) {
    console.error("scout/add failed", err);
    return fail(502, "maps_error", "Landmark search didn't answer. Try again in a moment.");
  }
}
