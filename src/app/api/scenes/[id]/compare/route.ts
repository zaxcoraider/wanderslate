import { z } from "zod";
import { getServerUser } from "@/server/auth";
import { REVIEW_MAX_BYTES } from "@/server/config";
import { adminDb } from "@/server/db";
import { compareTakes, type TakeImage } from "@/server/director";
import { fail, ok } from "@/server/http";
import { checkLimit, recordUsage } from "@/server/limits";
import type { ShotCardForNote } from "@/server/prompts/note";
import { headObject, readObject, smallKey, storageConfigured } from "@/server/storage";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const MAX_TAKES = 4;

// POST /api/scenes/:id/compare → the director compares the latest takes (2 to 4) and recommends one.
// Signed in → owns the scene → at least two takes → within limits → one vision call. Never keeps a take itself.
export async function POST(_request: Request, ctx: RouteContext<"/api/scenes/[id]/compare">) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Your session ended. Reload the page to carry on.");
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return fail(400, "bad_request", "That scene link isn't right.");
  if (!storageConfigured()) return fail(503, "storage_off", "Photos aren't switched on yet. Try again later.");
  const db = adminDb();
  const [{ data: scene }, takes] = await Promise.all([
    db.from("scenes").select("landmark_name, scene_title, pose, angle, expression, prop").eq("id", id.data).eq("user_id", user.id).maybeSingle(),
    db
      .from("photos")
      .select("id, s3_key", { count: "exact" })
      .eq("scene_id", id.data)
      .eq("user_id", user.id)
      .eq("kind", "take")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(MAX_TAKES),
  ]);
  if (!scene) return fail(404, "not_found", "We couldn't find that scene.");
  if (takes.error) return fail(500, "db_error", "Could not load your takes. Try again.");
  const rows = (takes.data ?? []) as { id: string; s3_key: string }[];
  if (rows.length < 2) return fail(409, "one_take", "Take at least two photos to compare.");
  const count = takes.count ?? rows.length;

  const limit = await checkLimit(user.id, "note");
  if (!limit.ok) return ok({ best: null, why: limit.message });

  const images: (TakeImage & { photoId: string })[] = [];
  for (const [i, row] of rows.entries()) {
    try {
      const small = smallKey(row.s3_key);
      const head = await headObject(small);
      if ((head.ContentLength ?? 0) > REVIEW_MAX_BYTES) continue;
      images.push({ number: count - i, photoId: row.id, jpeg: await readObject(small) });
    } catch {
      /* An old take without a review copy is skipped. */
    }
  }
  if (images.length < 2) return ok({ best: null, why: "These takes were saved before the director arrived. Take another to compare." });

  const result = await compareTakes(scene as ShotCardForNote, images.reverse());
  if (result.costEstimate > 0) await recordUsage(user.id, "note", result.costEstimate).catch(() => undefined);
  const pick = result.best == null ? null : images.find((t) => t.number === result.best);
  return ok({ best: pick ? { number: pick.number, photoId: pick.photoId } : null, why: result.why });
}
