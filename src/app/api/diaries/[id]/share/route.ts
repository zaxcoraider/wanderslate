import { randomBytes } from "node:crypto";
import { z } from "zod";
import { getServerUser } from "@/server/auth";
import { adminDb } from "@/server/db";
import { fail, ok } from "@/server/http";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ public: z.boolean() });

// POST /api/diaries/:id/share {public} → turns the share link on (always a fresh token) or off.
// Diaries are private by default; turning sharing off kills the old link for good (rules.md 2.6).
export async function POST(request: Request, ctx: RouteContext<"/api/diaries/[id]/share">) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Your session ended. Reload the page to carry on.");
  const id = z.uuid().safeParse((await ctx.params).id);
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!id.success || !body.success) return fail(400, "bad_request", "That request isn't right.");

  const db = adminDb();
  const { count } = await db.from("pages").select("id", { count: "exact", head: true }).eq("diary_id", id.data).eq("user_id", user.id);
  if (body.data.public && !count) return fail(409, "not_assembled", "Make the storybook before you share it.");

  const token = body.data.public ? randomBytes(16).toString("base64url") : null;
  const { data, error } = await db
    .from("diaries")
    .update({ is_public: body.data.public, share_token: token, updated_at: new Date().toISOString() })
    .eq("id", id.data)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();
  if (error) return fail(500, "db_error", "We couldn't change sharing. Try again.");
  if (!data) return fail(404, "not_found", "We couldn't find that trip.");
  return ok({ share: token ? { token } : null });
}
