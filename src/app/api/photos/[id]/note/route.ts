import { z } from "zod";
import { getServerUser } from "@/server/auth";
import { REVIEW_MAX_BYTES } from "@/server/config";
import { adminDb } from "@/server/db";
import { reviewPhoto } from "@/server/director";
import { MODEL_ID } from "@/server/ai";
import { fail, ok } from "@/server/http";
import { checkLimit, recordUsage } from "@/server/limits";
import { noteExtras, type ShotCardForNote } from "@/server/prompts/note";
import { headObject, readObject, smallKey, storageConfigured } from "@/server/storage";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// POST /api/photos/:id/note → the director checks the photo against its shot card.
// Signed in → owns the photo → note already saved? return it → within limits → vision check → save.
export async function POST(request: Request, ctx: RouteContext<"/api/photos/[id]/note">) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Your session ended. Reload the page to carry on.");
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return fail(400, "bad_request", "That photo link isn't right.");
  // Scenery-only shots (chosen on the shooting screen): no person needed.
  const scenery = z.object({ scenery: z.boolean().optional() }).safeParse(await request.json().catch(() => ({}))).data?.scenery === true;
  if (!storageConfigured()) return fail(503, "storage_off", "Photos aren't switched on yet. Try again later.");

  const db = adminDb();
  const { data: photo, error } = await db.from("photos").select("id, scene_id, s3_key").eq("id", id.data).eq("user_id", user.id).eq("kind", "take").maybeSingle();
  if (error) return fail(500, "db_error", "We couldn't load that photo. Try again.");
  if (!photo) return fail(404, "not_found", "We couldn't find that photo.");
  const p = photo as { id: string; scene_id: string; s3_key: string };

  // One note per photo: asking again costs nothing.
  const { data: saved } = await db
    .from("director_notes")
    .select("verdict, note, checks_json")
    .eq("photo_id", p.id)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (saved) {
    const s = saved as { verdict: string; note: string; checks_json: unknown };
    return ok({ verdict: s.verdict, note: s.note, ...noteExtras(s.checks_json), source: "saved" });
  }

  const { data: scene } = await db
    .from("scenes")
    .select("landmark_name, scene_title, pose, angle, expression, prop")
    .eq("id", p.scene_id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!scene) return fail(404, "not_found", "We couldn't find the scene for that photo.");

  const limit = await checkLimit(user.id, "note");
  if (!limit.ok) return ok({ verdict: null, note: limit.message, source: "limit" });

  let jpeg: Uint8Array;
  try {
    const small = smallKey(p.s3_key);
    const head = await headObject(small);
    if ((head.ContentLength ?? 0) > REVIEW_MAX_BYTES) throw new Error("review copy too large");
    jpeg = await readObject(small);
  } catch (err) {
    console.error("note: review copy missing", err instanceof Error ? err.message : err);
    return ok({ verdict: null, note: "This photo was saved before the director arrived. Take it again to get a note.", source: "fallback" });
  }

  const result = await reviewPhoto(scene as ShotCardForNote, jpeg, { scenery });
  if (result.source === "ai" && result.verdict) {
    const { error: insertError } = await db.from("director_notes").insert({
      photo_id: p.id,
      user_id: user.id,
      verdict: result.verdict,
      note: result.note,
      checks_json: { ...(result.checks ?? {}), scenery },
      model_id: MODEL_ID,
    });
    if (insertError) console.error("note: save failed", insertError.message);
  }
  if (result.source === "ai") await recordUsage(user.id, "note", result.costEstimate).catch(() => undefined);

  return ok({ verdict: result.verdict, note: result.note, ...noteExtras(result.checks), source: result.source });
}
