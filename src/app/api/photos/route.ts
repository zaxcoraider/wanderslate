import { z } from "zod";
import { getServerUser } from "@/server/auth";
import { adminDb } from "@/server/db";
import { fail, ok } from "@/server/http";
import { presignView, storageConfigured } from "@/server/storage";

export const dynamic = "force-dynamic";

// GET /api/photos?scene_id=… → a short-lived view link, take count and director's note for the latest take of the user's own scene.
export async function GET(request: Request) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Your session ended. Reload the page to carry on.");
  const sceneId = z.uuid().safeParse(new URL(request.url).searchParams.get("scene_id"));
  if (!sceneId.success) return fail(400, "bad_request", "That scene link isn't right.");
  if (!storageConfigured()) return ok({ photo: null });

  const { data, error } = await adminDb()
    .from("photos")
    .select("id, s3_key, width, height")
    .eq("scene_id", sceneId.data)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return fail(500, "db_error", "We couldn't load that photo. Try again.");
  if (!data) return ok({ photo: null, takes: 0 });
  const p = data as { id: string; s3_key: string; width: number; height: number };

  const [takes, note, url] = await Promise.all([
    adminDb().from("photos").select("id", { count: "exact", head: true }).eq("scene_id", sceneId.data).eq("user_id", user.id),
    adminDb().from("director_notes").select("verdict, note").eq("photo_id", p.id).eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    presignView(p.s3_key),
  ]);
  return ok({
    photo: { id: p.id, width: p.width, height: p.height, url },
    takes: takes.count ?? 1,
    note: (note.data as { verdict: "approve" | "retake"; note: string } | null) ?? null,
  });
}
