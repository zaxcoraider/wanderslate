import { z } from "zod";
import { getServerUser } from "@/server/auth";
import { adminDb } from "@/server/db";
import { LOCATION_COST_PER_SEARCH } from "@/server/config";
import { fail, ok } from "@/server/http";
import { checkLimit, recordUsage } from "@/server/limits";
import { locationConfigured, placeHours } from "@/server/location";
import { scoutSchema } from "@/lib/planner";

export const dynamic = "force-dynamic";

const body = z.object({ ids: z.array(z.string().min(1).max(1024)).min(1).max(12) });

/**
 * POST { ids } → opening hours for these stops where Amazon Location lists them ({ [id]: lines | null }).
 * Only stops from this trip's own scouted list. Counts as one place search per request.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/diaries/[id]/scout/hours">) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Reload to reopen your trip.");
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return fail(400, "bad_request", "Check the trip link.");
  const input = body.safeParse(await request.json().catch(() => null));
  if (!input.success) return fail(400, "bad_request", "No stops to look up.");
  const { data, error } = await adminDb().from("diaries").select("scout").eq("id", id.data).eq("user_id", user.id).maybeSingle();
  if (error) return fail(503, "db_error", "Could not load your walk. Try again.");
  if (!data) return fail(404, "missing", "Trip not found.");
  const pool = scoutSchema.safeParse((data as { scout: unknown }).scout);
  if (!pool.success || !locationConfigured()) return fail(409, "unavailable", "Opening hours aren't available for this trip.");
  const known = new Set(pool.data.map((p) => p.id));
  const ids = [...new Set(input.data.ids)].filter((i) => known.has(i));
  const limit = await checkLimit(user.id, "search");
  if (!limit.ok) return fail(429, limit.reason, "Opening hours are paused for today.");
  await recordUsage(user.id, "search", LOCATION_COST_PER_SEARCH).catch(() => undefined);
  const hours: Record<string, string[] | null> = {};
  await Promise.all(
    ids.map(async (i) => {
      hours[i] = await placeHours(i).catch(() => null);
    }),
  );
  return ok({ hours });
}
