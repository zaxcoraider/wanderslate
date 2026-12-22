import { z } from "zod";
import { getServerUser } from "@/server/auth";
import { adminDb } from "@/server/db";
import { fail, ok } from "@/server/http";
import { photoOwners } from "@/server/account";
import { keyBelongsTo, presignView, smallKey, storageConfigured } from "@/server/storage";

export const dynamic = "force-dynamic";

// GET /api/diaries/:id/kept → short-lived links to the small copy of each kept take, by scene, for the
// owner's storyboard film strip. Only the owner's own photos under their own key prefix.
export async function GET(_request: Request, ctx: RouteContext<"/api/diaries/[id]/kept">) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Your session ended. Reload the page to carry on.");
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return fail(400, "bad_request", "That trip link isn't right.");
  if (!storageConfigured()) return ok({ photos: {} });

  const { data: scenes, error } = await adminDb()
    .from("scenes")
    .select("id, kept_photo_id")
    .eq("diary_id", id.data)
    .eq("user_id", user.id)
    .not("kept_photo_id", "is", null);
  if (error) return fail(500, "db_error", "We couldn't load your photos. Try again.");
  const rows = (scenes ?? []) as { id: string; kept_photo_id: string }[];
  if (!rows.length) return ok({ photos: {} });

  const { data: photos, error: photoError } = await adminDb()
    .from("photos")
    .select("id, scene_id, s3_key")
    .in(
      "id",
      rows.map((r) => r.kept_photo_id),
    )
    .eq("user_id", user.id);
  if (photoError) return fail(500, "db_error", "We couldn't load your photos. Try again.");
  const mine = (photos ?? []) as { id: string; scene_id: string; s3_key: string }[];
  const owners = await photoOwners(
    user.id,
    mine.map((p) => p.s3_key),
  ).catch(() => null);
  if (!owners) return fail(503, "db_error", "We couldn't load your photos. Try again.");
  const out: Record<string, string> = {};
  await Promise.all(
    mine
      .filter((p) => keyBelongsTo(p.s3_key, owners, p.scene_id) && rows.some((r) => r.id === p.scene_id && r.kept_photo_id === p.id))
      .map(async (p) => {
        out[p.scene_id] = await presignView(smallKey(p.s3_key));
      }),
  );
  return ok({ photos: out });
}
