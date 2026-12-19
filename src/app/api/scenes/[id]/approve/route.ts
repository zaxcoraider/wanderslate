import { z } from "zod";
import { getServerUser } from "@/server/auth";
import { adminDb } from "@/server/db";
import { fail, ok } from "@/server/http";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ photo_id: z.uuid() });

// POST /api/scenes/:id/approve → "Use this take": the selected photo becomes the scene's take.
// The user always decides (rules.md 2.5), whatever the director said.
export async function POST(request: Request, ctx: RouteContext<"/api/scenes/[id]/approve">) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Your session ended. Reload the page to carry on.");
  const id = z.uuid().safeParse((await ctx.params).id);
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!id.success || !body.success) return fail(400, "bad_request", "That take link isn't right.");

  const db = adminDb();
  const { data: selected, error } = await db
    .from("photos")
    .select("id")
    .eq("scene_id", id.data)
    .eq("user_id", user.id)
    .eq("kind", "take")
    .eq("id", body.data.photo_id)
    .maybeSingle();
  if (error) return fail(500, "db_error", "We couldn't save that. Try again.");
  if (!selected) return fail(404, "not_found", "Choose a take from this scene.");
  const { error: updateError } = await db
    .from("scenes")
    .update({ status: "approved", kept_photo_id: body.data.photo_id })
    .eq("id", id.data)
    .eq("user_id", user.id);
  if (updateError) return fail(500, "db_error", "We couldn't save that. Try again.");
  return ok({ status: "approved" });
}
