import { z } from "zod";
import { getServerUser } from "@/server/auth";
import { adminDb } from "@/server/db";
import { fail } from "@/server/http";
import { mapShape, routeMapResponse } from "@/server/route-map";

export const dynamic = "force-dynamic";

// GET /api/diaries/:id/map → PNG of the diary's stops in walking order (owner only).
export async function GET(request: Request, ctx: RouteContext<"/api/diaries/[id]/map">) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Your session ended. Reload the page to carry on.");
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return fail(400, "bad_request", "That trip link isn't right.");
  const { data } = await adminDb().from("diaries").select("id").eq("id", id.data).eq("user_id", user.id).maybeSingle();
  if (!data) return fail(404, "not_found", "We couldn't find that trip.");
  return routeMapResponse(id.data, "private, max-age=86400", mapShape(request));
}
