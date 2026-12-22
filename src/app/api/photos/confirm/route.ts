import { z } from "zod";
import { EXTRAS_PER_SCENE, PHOTO_MAX_BYTES } from "@/lib/schemas";
import { getServerUser } from "@/server/auth";
import { adminDb } from "@/server/db";
import { fail, ok } from "@/server/http";
import { REVIEW_MAX_BYTES } from "@/server/config";
import { photoOwners } from "@/server/account";
import { deleteObject, hasExif, headObject, keyBelongsTo, presignView, smallKey, storageConfigured } from "@/server/storage";

export const dynamic = "force-dynamic";

const confirmSchema = z.object({
  scene_id: z.uuid(),
  key: z.string().max(300),
  width: z.number().int().positive().max(8000),
  height: z.number().int().positive().max(8000),
  kind: z.enum(["take", "extra"]).default("take"),
});

// After the browser uploads: check the object is ours, is a small JPEG with no EXIF, then record it.
export async function POST(request: Request) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Your session ended. Reload the page to carry on.");
  if (!storageConfigured()) return fail(503, "storage_off", "Photo uploads aren't switched on yet. Try again later.");

  const parsed = confirmSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400, "bad_request", "Something was off with that upload. Try again.");
  const { scene_id, key, width, height, kind } = parsed.data;
  // An upload started as a guest can finish just after that guest added an email.
  const owners = await photoOwners(user.id, [key]).catch(() => null);
  if (!owners) return fail(503, "db_error", "We couldn't save that photo just now. Try again.");
  if (!keyBelongsTo(key, owners, scene_id)) return fail(403, "forbidden", "That upload doesn't belong to you.");

  const db = adminDb();
  const { data: scene } = await db.from("scenes").select("id").eq("id", scene_id).eq("user_id", user.id).maybeSingle();
  if (!scene) return fail(404, "not_found", "We couldn't find that scene.");

  // Sent again after a lost answer (bad signal): this upload is already recorded, so answer the same way.
  const { data: done } = await db.from("photos").select("id, kind").eq("s3_key", key).eq("user_id", user.id).maybeSingle();
  if (done) {
    const prior = done as { id: string; kind: string };
    const { data: sc } = await db.from("scenes").select("kept_photo_id").eq("id", scene_id).eq("user_id", user.id).maybeSingle();
    const kept = (sc as { kept_photo_id: string | null } | null)?.kept_photo_id === prior.id;
    return ok({ photo_id: prior.id, kept, view_url: await presignView(prior.kind === "extra" ? smallKey(key) : key) });
  }
  if (kind === "extra") {
    const { count } = await db.from("photos").select("id", { count: "exact", head: true }).eq("scene_id", scene_id).eq("user_id", user.id).eq("kind", "extra");
    if ((count ?? 0) >= EXTRAS_PER_SCENE) {
      await Promise.all([deleteObject(key), deleteObject(smallKey(key))]).catch(() => undefined);
      return fail(409, "extras_full", `This scene already has ${EXTRAS_PER_SCENE} extra shots. Remove one to add another.`);
    }
  }

  // Both the full photo and its small review copy must be JPEGs within size, with no EXIF.
  const small = smallKey(key);
  const problem = (await checkJpeg(key, PHOTO_MAX_BYTES)) ?? (await checkJpeg(small, REVIEW_MAX_BYTES));
  if (problem) {
    await Promise.all([deleteObject(key), deleteObject(small)]).catch(() => undefined);
    return problem;
  }

  const { data: photo, error } = await db
    .from("photos")
    .insert({ scene_id, user_id: user.id, s3_key: key, width, height, exif_stripped: true, kind })
    .select("id")
    .single();
  if (error || !photo) return fail(500, "db_error", "We saved the photo but couldn't record it. Try again.");
  const photoId = (photo as { id: string }).id;
  // Only a new take changes the scene; extras don't. The first take goes in the book straight away (so a
  // book is never empty because nobody tapped "Use this take"); later retakes stay private until chosen.
  let kept = false;
  if (kind === "take") {
    const first = await db
      .from("scenes")
      .update({ status: "shot", kept_photo_id: photoId })
      .eq("id", scene_id)
      .eq("user_id", user.id)
      .is("kept_photo_id", null)
      .select("id")
      .maybeSingle();
    kept = !!first.data;
    if (!kept) await db.from("scenes").update({ status: "shot" }).eq("id", scene_id).eq("user_id", user.id);
  }

  return ok({ photo_id: photoId, kept, view_url: await presignView(kind === "extra" ? small : key) });
}

async function checkJpeg(key: string, maxBytes: number) {
  let head;
  try {
    head = await headObject(key);
  } catch {
    return fail(400, "missing_upload", "The upload didn't finish. Try again.");
  }
  if (head.ContentType !== "image/jpeg" || (head.ContentLength ?? 0) > maxBytes) {
    return fail(400, "bad_file", "That file isn't a photo. Upload a JPG or PNG under 10 MB.");
  }
  if (await hasExif(key)) {
    return fail(400, "exif", "That photo still had location data, so we didn't keep it. Try again from the app.");
  }
  return null;
}
