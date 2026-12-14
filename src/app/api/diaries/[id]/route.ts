import { z } from "zod";
import { getServerUser } from "@/server/auth";
import { adminDb } from "@/server/db";
import { fail, ok } from "@/server/http";
import { deleteObject, smallKey, storageConfigured } from "@/server/storage";

export const dynamic = "force-dynamic";

// DELETE /api/diaries/:id → deletes the trip for good: its photos in S3 (full and small copies) first,
// then the trip row; scenes, photos, notes and pages go with it (on delete cascade). A share link dies too.
export async function DELETE(_request: Request, ctx: RouteContext<"/api/diaries/[id]">) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Your session ended. Reload the page to carry on.");
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return fail(400, "bad_request", "That request isn't right.");

  const db = adminDb();
  const { data: diary } = await db.from("diaries").select("id").eq("id", id.data).eq("user_id", user.id).maybeSingle();
  if (!diary) return fail(404, "not_found", "We couldn't find that trip.");

  const { data: scenes } = await db.from("scenes").select("id").eq("diary_id", id.data).eq("user_id", user.id);
  const sceneIds = ((scenes ?? []) as { id: string }[]).map((s) => s.id);
  if (sceneIds.length && storageConfigured()) {
    const { data: photos, error } = await db.from("photos").select("s3_key").in("scene_id", sceneIds).eq("user_id", user.id);
    if (error) return fail(500, "db_error", "We couldn't delete the trip. Try again.");
    for (const { s3_key } of (photos ?? []) as { s3_key: string }[]) {
      // Only the user's own folder, whatever the row says.
      if (!s3_key.startsWith(`photos/${user.id}/`)) continue;
      await Promise.all([deleteObject(s3_key), deleteObject(smallKey(s3_key))]).catch(() => undefined);
    }
  }

  const { error } = await db.from("diaries").delete().eq("id", id.data).eq("user_id", user.id);
  if (error) return fail(500, "db_error", "We couldn't delete the trip. Try again.");
  return ok({ deleted: true });
}
