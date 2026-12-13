import { z } from "zod";
import { getServerUser } from "@/server/auth";
import { adminDb } from "@/server/db";
import { fail } from "@/server/http";
import { locationConfigured, staticRouteMap, type LngLat } from "@/server/location";

export const dynamic = "force-dynamic";

// GET /api/diaries/:id/map → PNG of the diary's stops in walking order (owner only).
export async function GET(_request: Request, ctx: RouteContext<"/api/diaries/[id]/map">) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Sign in to see the map.");
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return fail(400, "bad_request", "That diary link isn't right.");
  if (!locationConfigured()) return fail(503, "maps_off", "Maps aren't switched on yet.");

  const { data, error } = await adminDb()
    .from("scenes")
    .select("landmark_lat, landmark_lng")
    .eq("diary_id", id.data)
    .eq("user_id", user.id)
    .order("order_index");
  if (error) return fail(500, "db_error", "We couldn't load the map.");
  const points = ((data ?? []) as { landmark_lat: number | null; landmark_lng: number | null }[])
    .filter((s) => s.landmark_lat != null && s.landmark_lng != null)
    .map((s) => [s.landmark_lng, s.landmark_lat] as LngLat);
  if (points.length === 0) return fail(404, "no_points", "This diary has no map locations.");

  try {
    const png = await staticRouteMap(points);
    return new Response(png, { headers: { "content-type": "image/png", "cache-control": "private, max-age=86400" } });
  } catch (err) {
    console.error("map failed", err);
    return fail(502, "maps_error", "The map didn't load.");
  }
}
