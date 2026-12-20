import { z } from "zod";
import { getServerUser } from "@/server/auth";
import { adminDb } from "@/server/db";
import { NextResponse } from "next/server";
import { fail } from "@/server/http";
import { landmarkPhoto, viewPhoto, type PhotoView } from "@/server/landmark-photo";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// GET /api/diaries/:id/previews → for each scene of the owner's trip: a credited Wikimedia photo of the landmark,
// or { map: true } (the page then shows /api/scenes/:id/map). Looked up once per landmark, then read from S3.
export async function GET(_request: Request, ctx: RouteContext<"/api/diaries/[id]/previews">) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Your session ended. Reload the page to carry on.");
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return fail(400, "bad_request", "That trip link isn't right.");

  const { data, error } = await adminDb()
    .from("scenes")
    .select("id, landmark_name, landmark_lat, landmark_lng")
    .eq("diary_id", id.data)
    .eq("user_id", user.id)
    .order("order_index");
  if (error) return fail(500, "db_error", "We couldn't load the stops. Try again.");
  const scenes = (data ?? []) as { id: string; landmark_name: string; landmark_lat: number | null; landmark_lng: number | null }[];

  const previews: Record<string, { photo: PhotoView } | { map: true }> = {};
  // A few at a time: polite to Wikipedia, and fast enough for six to eight stops.
  for (let i = 0; i < scenes.length; i += 3) {
    await Promise.all(
      scenes.slice(i, i + 3).map(async (s) => {
        if (s.landmark_lat == null || s.landmark_lng == null) return;
        const photo = await viewPhoto(await landmarkPhoto(s.landmark_name, s.landmark_lat, s.landmark_lng)).catch(() => null);
        previews[s.id] = photo ? { photo } : { map: true };
      }),
    );
  }
  // Photo links last an hour; the browser may reuse this answer for half of that.
  return NextResponse.json({ ok: true, previews }, { headers: { "cache-control": "private, max-age=1800" } });
}
