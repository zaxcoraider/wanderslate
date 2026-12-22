import { z } from "zod";
import { getServerUser } from "@/server/auth";
import { adminDb } from "@/server/db";
import { fail, ok } from "@/server/http";
import { removeUserPhotos } from "@/server/account";
import { storageConfigured } from "@/server/storage";

export const dynamic = "force-dynamic";

// DELETE /api/photos/:id → removes one of the user's extra shots: both S3 copies, then the row.
// Takes can't be removed here (the latest take is the scene's main photo; a retake replaces it).
export async function DELETE(_request: Request, ctx: RouteContext<"/api/photos/[id]">) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Your session ended. Reload the page to carry on.");
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return fail(400, "bad_request", "That photo link isn't right.");

  const db = adminDb();
  const { data: photo, error } = await db.from("photos").select("id, s3_key").eq("id", id.data).eq("user_id", user.id).eq("kind", "extra").maybeSingle();
  if (error) return fail(500, "db_error", "We couldn't remove that photo. Try again.");
  if (!photo) return fail(404, "not_found", "We couldn't find that photo.");
  const key = (photo as { s3_key: string }).s3_key;

  // Files first: if storage fails, the row stays so a retry can find and remove them.
  if (storageConfigured() && (await removeUserPhotos(user.id, [key])).failed)
    return fail(502, "storage_error", "We couldn't remove that photo from storage. It's still there; try again.");
  const { error: delError } = await db.from("photos").delete().eq("id", id.data).eq("user_id", user.id);
  if (delError) return fail(500, "db_error", "We couldn't remove that photo. Try again.");
  return ok({ deleted: true });
}
