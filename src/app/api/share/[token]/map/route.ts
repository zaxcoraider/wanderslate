import { fail } from "@/server/http";
import { mapShape, routeMapResponse } from "@/server/route-map";
import { sharedDiaryId } from "@/server/share";

export const dynamic = "force-dynamic";

// GET /api/share/:token/map → the route map of a shared diary (anyone with the link, while sharing is on).
export async function GET(request: Request, ctx: RouteContext<"/api/share/[token]/map">) {
  const diaryId = await sharedDiaryId((await ctx.params).token);
  if (!diaryId) return fail(404, "not_found", "This storybook isn't shared.");
  return routeMapResponse(diaryId, "private, max-age=3600", mapShape(request));
}
