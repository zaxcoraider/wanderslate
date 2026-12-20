import { z } from "zod";
import { getServerUser } from "@/server/auth";
import { adminDb } from "@/server/db";
import { fail } from "@/server/http";
import { locationConfigured } from "@/server/location";
import { cachedMap } from "@/server/route-map";

export const dynamic = "force-dynamic";

// GET /api/scenes/:id/map → PNG street map centred on one stop (owner only). Drawn once, then kept in S3.
export async function GET(_request: Request, ctx: RouteContext<"/api/scenes/[id]/map">) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Your session ended. Reload the page to carry on.");
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return fail(400, "bad_request", "That scene link isn't right.");
  if (!locationConfigured()) return fail(503, "maps_off", "Maps aren't switched on yet.");
  const { data } = await adminDb().from("scenes").select("landmark_lat, landmark_lng").eq("id", id.data).eq("user_id", user.id).maybeSingle();
  const s = data as { landmark_lat: number | null; landmark_lng: number | null } | null;
  if (!s || s.landmark_lat == null || s.landmark_lng == null) return fail(404, "not_found", "This stop has no map location.");
  try {
    const png = await cachedMap([[s.landmark_lng, s.landmark_lat]], "strip");
    return new Response(Buffer.from(png), { headers: { "content-type": "image/png", "cache-control": "private, max-age=86400" } });
  } catch (err) {
    console.error("stop map failed", err);
    return fail(502, "maps_error", "The map didn't load.");
  }
}
