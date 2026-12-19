import { z } from "zod";
import { getServerUser } from "@/server/auth";
import { adminDb } from "@/server/db";
import { fail, ok } from "@/server/http";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ photo_id: z.uuid() });

// POST /api/scenes/:id/approve → "Use this take": the latest photo becomes the scene's take.
// The user always decides (rules.md 2.5), whatever the director said.
export async function POST(request: Request, ctx: RouteContext<"/api/scenes/[id]/approve">) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Your session ended. Reload the page to carry on.");
  const id = z.uuid().safeParse((await ctx.params).id);
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!id.success || !body.success) return fail(400, "bad_request", "That take link isn't right.");

  const db = adminDb();
  const { data: latest, error } = await db
    .from("photos")
    .select("id")
    .eq("scene_id", id.data)
    .eq("user_id", user.id)
    .eq("kind", "take")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return fail(500, "db_error", "We couldn't save that. Try again.");
  if (!latest) return fail(404, "not_found", "Take a photo for this scene first.");
  if ((latest as { id: string }).id !== body.data.photo_id) return fail(409, "stale", "There's a newer take for this scene. Reload the page.");

  const { error: updateError } = await db.from("scenes").update({ status: "approved" }).eq("id", id.data).eq("user_id", user.id);
  if (updateError) return fail(500, "db_error", "We couldn't save that. Try again.");
  return ok({ status: "approved" });
}
