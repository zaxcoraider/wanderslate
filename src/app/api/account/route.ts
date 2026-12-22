import { z } from "zod";
import { allRows, deleteUser, removeUserPhotos } from "@/server/account";
import { getServerUser } from "@/server/auth";
import { fail, ok } from "@/server/http";
import { storageConfigured } from "@/server/storage";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// DELETE /api/account → removes this person for good: photo files first, then the account or guest. Trips, scenes,
// notes, storybooks, share links and usage counts go with it (on delete cascade).
export async function DELETE(request: Request) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Your session ended. Sign in again to carry on.");
  const parsed = z.object({ confirm: z.literal("delete everything") }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400, "bad_request", "That request isn't right.");
  try {
    if (storageConfigured()) {
      const keys = (await allRows<{ s3_key: string }>("photos", "id, s3_key", user.id)).map((p) => p.s3_key);
      let failed = 0;
      for (let i = 0; i < keys.length; i += 50) failed += (await removeUserPhotos(user.id, keys.slice(i, i + 50))).failed;
      if (failed)
        return fail(502, "storage_error", `We couldn't remove ${failed === 1 ? "1 photo" : `${failed} photos`} from storage, so nothing else was deleted. Try again.`);
    }
    const { error } = await deleteUser(user.id);
    if (error) throw new Error(error.code ?? error.message);
    return ok({ deleted: true });
  } catch (err) {
    console.error("account delete failed", err);
    return fail(503, "delete_failed", "We couldn't finish deleting. Try again in a moment.");
  }
}
