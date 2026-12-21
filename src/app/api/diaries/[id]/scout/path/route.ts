import { z } from "zod";
import { getServerUser } from "@/server/auth";
import { adminDb } from "@/server/db";
import { LOCATION_COST_PER_SEARCH } from "@/server/config";
import { fail, ok } from "@/server/http";
import { checkLimit, recordUsage } from "@/server/limits";
import { locationConfigured, walkingPath } from "@/server/location";
import { scoutSchema } from "@/lib/planner";
import { simplifyLine } from "@/lib/map-fit";

export const dynamic = "force-dynamic";

const body = z.object({ ids: z.array(z.string().min(1).max(1024)).min(2).max(12) });

/**
 * POST { ids } → the walking path along real streets through these stops, in this order ([lng, lat], simplified),
 * plus its length and time. Only stops from this trip's own scouted list: the browser sends IDs, never positions.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/diaries/[id]/scout/path">) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Reload to reopen your trip.");
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return fail(400, "bad_request", "Check the trip link.");
  const input = body.safeParse(await request.json().catch(() => null));
  if (!input.success || new Set(input.data.ids).size !== input.data.ids.length) return fail(400, "bad_request", "Pick at least two stops.");
  const { data, error } = await adminDb().from("diaries").select("scout").eq("id", id.data).eq("user_id", user.id).maybeSingle();
  if (error) return fail(503, "db_error", "Could not load your walk. Try again.");
  if (!data) return fail(404, "missing", "Trip not found.");
  const pool = scoutSchema.safeParse((data as { scout: unknown }).scout);
  if (!pool.success || !locationConfigured()) return fail(409, "unavailable", "Street paths aren't available for this trip.");
  const byId = new Map(pool.data.map((p) => [p.id, p]));
  const stops = input.data.ids.map((i) => byId.get(i));
  if (stops.some((s) => !s)) return fail(400, "bad_request", "One of those stops isn't on this walk any more. Reload and try again.");
  const limit = await checkLimit(user.id, "search");
  if (!limit.ok) return fail(429, limit.reason, "Street paths are paused for today. The straight-line map still works.");
  try {
    await recordUsage(user.id, "search", LOCATION_COST_PER_SEARCH);
    const route = await walkingPath(stops.map((s) => s!.position));
    if (!route) return fail(502, "maps_error", "The street path didn't load.");
    return ok({ path: simplifyLine(route.path, 150), metres: route.distanceM ?? null, seconds: route.durationS ?? null });
  } catch (err) {
    console.error("scout/path failed", err);
    return fail(502, "maps_error", "The street path didn't load.");
  }
}
