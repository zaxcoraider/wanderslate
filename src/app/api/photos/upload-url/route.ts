import { uploadRequestSchema } from "@/lib/schemas";
import { getServerUser } from "@/server/auth";
import { adminDb } from "@/server/db";
import { fail, ok } from "@/server/http";
import { photoKey, presignUpload, smallKey, storageConfigured } from "@/server/storage";

export const dynamic = "force-dynamic";

// Signed in → owns the scene → valid file → 5-minute upload links to the user's own prefix, locked to the exact sizes.
export async function POST(request: Request) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Your session ended. Reload the page to carry on.");
  if (!storageConfigured()) return fail(503, "storage_off", "Photo uploads aren't switched on yet. Try again later.");

  const parsed = uploadRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400, "bad_file", "That file isn't a photo. Upload a JPG or PNG under 10 MB.");

  const { data: scene, error } = await adminDb()
    .from("scenes")
    .select("id")
    .eq("id", parsed.data.scene_id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) return fail(500, "db_error", "We couldn't check that scene. Try again.");
  if (!scene) return fail(404, "not_found", "We couldn't find that scene.");

  // The browser re-encodes every photo as JPEG (which also drops EXIF) before upload.
  const key = photoKey(user.id, parsed.data.scene_id);
  const [url, small_url] = await Promise.all([
    presignUpload(key, "image/jpeg", parsed.data.size),
    presignUpload(smallKey(key), "image/jpeg", parsed.data.small_size),
  ]);
  return ok({ key, url, small_url });
}
