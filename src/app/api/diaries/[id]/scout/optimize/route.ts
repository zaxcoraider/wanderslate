import { z } from "zod";
import { getServerUser } from "@/server/auth";
import { adminDb } from "@/server/db";
import { LOCATION_COST_PER_SEARCH } from "@/server/config";
import { fail, ok } from "@/server/http";
import { checkLimit, recordUsage } from "@/server/limits";
import { locationConfigured, pinnedWalkingOrder } from "@/server/location";
import { scoutSchema } from "@/lib/planner";

export const dynamic = "force-dynamic";

const body = z.object({ ids: z.array(z.string().min(1).max(1024)).min(3).max(12), end: z.boolean().default(false) });

/**
 * POST { ids, end } → the same stops in the shortest order on real streets (Amazon Location, walking).
 * ids[0] is the start; with end=true the last id stays the finish. Only stops from this trip's own
 * scouted list are used: the browser sends IDs, never positions.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/diaries/[id]/scout/optimize">) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Reload to reopen your trip.");
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return fail(400, "bad_request", "Check the trip link.");
  const input = body.safeParse(await request.json().catch(() => null));
  if (!input.success || new Set(input.data.ids).size !== input.data.ids.length) return fail(400, "bad_request", "Pick at least three stops.");
  const { data, error } = await adminDb().from("diaries").select("scout,status").eq("id", id.data).eq("user_id", user.id).maybeSingle();
  if (error) return fail(503, "db_error", "Could not load your walk. Try again.");
  if (!data) return fail(404, "missing", "Trip not found.");
  const pool = scoutSchema.safeParse((data as { scout: unknown }).scout);
  if (!pool.success || !locationConfigured()) return fail(409, "unavailable", "Walking times aren't available for this trip.");
  const byId = new Map(pool.data.map((p) => [p.id, p]));
  const stops = input.data.ids.map((i) => byId.get(i));
  if (stops.some((s) => !s)) return fail(400, "bad_request", "One of those stops isn't on this walk any more. Reload and try again.");
  const limit = await checkLimit(user.id, "search");
  if (!limit.ok) return fail(429, limit.reason, "Walking times are paused for today. Your estimated order still works.");
  try {
    await recordUsage(user.id, "search", LOCATION_COST_PER_SEARCH);
    const best = await pinnedWalkingOrder(stops as NonNullable<(typeof stops)[number]>[], input.data.end);
    if (!best) return fail(502, "maps_error", "Walking times didn't answer. Your estimated order still works.");
    return ok({ ids: best.stops.map((s) => s.id), metres: best.distanceM ?? null, seconds: best.durationS ?? null });
  } catch (err) {
    console.error("scout/optimize failed", err);
    return fail(502, "maps_error", "Walking times didn't answer. Your estimated order still works.");
  }
}
