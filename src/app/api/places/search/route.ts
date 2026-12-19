import { checkLimit, recordUsage } from "@/server/limits";
import { LOCATION_COST_PER_SEARCH } from "@/server/config";
import { z } from "zod";
import { getServerUser } from "@/server/auth";
import { fail, ok } from "@/server/http";
import { BROAD_PLACE_TYPES, geocode, locationConfigured, suggestPlaces } from "@/server/location";

export const dynamic = "force-dynamic";

const query = z.string().trim().min(2).max(120);

// GET /api/places/search?q=… → up to 5 real places (signed-in users only, to protect the map quota).
export async function GET(request: Request) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Your session ended. Reload the page to carry on.");
  const q = query.safeParse(new URL(request.url).searchParams.get("q"));
  if (!q.success) return ok({ places: [] });
  if (!locationConfigured()) return fail(503, "maps_off", "Place search isn't switched on yet. Type the place name and continue.");
  const limit = await checkLimit(user.id, "search");
  if (!limit.ok) return fail(429, limit.reason, "Place search is paused. Type a place to use a ready-made script.");
  try {
    await recordUsage(user.id, "search", LOCATION_COST_PER_SEARCH);
    // Suggest first (it knows travel places); geocode if Suggest fails or finds nothing.
    let places = await suggestPlaces(q.data).catch((err: unknown) => {
      console.error("places/suggest failed, using geocode", err);
      return [];
    });
    if (places.length === 0) places = await geocode(q.data);
    return ok({
      places: places.map((p) => ({
        id: p.id,
        name: p.name,
        address: p.address,
        lng: p.position[0],
        lat: p.position[1],
        broad: BROAD_PLACE_TYPES.has(p.category ?? ""),
      })),
    });
  } catch (err) {
    console.error("places/search failed", err);
    return fail(502, "maps_error", "Place search didn't answer. Try again, or type the place name and continue.");
  }
}
