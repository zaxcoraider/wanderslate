import { randomBytes } from "node:crypto";
import { z } from "zod";
import { getServerUser } from "@/server/auth";
import { adminDb } from "@/server/db";
import { fail, ok } from "@/server/http";
import { hashPassword } from "@/server/share";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  public: z.boolean(),
  /** How long the link works: 1, 7 or 30 days, or until the owner turns it off (missing). */
  days: z.union([z.literal(1), z.literal(7), z.literal(30)]).optional(),
  /** Optional password readers must type. */
  password: z.string().trim().min(4).max(64).optional(),
});

// POST /api/diaries/:id/share {public, days?, password?} → turns the share link on (always a fresh token,
// with its own end date and password) or off. Diaries are private by default; turning sharing off kills the
// old link for good, and so does making a new one (rules.md 2.6).
export async function POST(request: Request, ctx: RouteContext<"/api/diaries/[id]/share">) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Your session ended. Reload the page to carry on.");
  const id = z.uuid().safeParse((await ctx.params).id);
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!id.success) return fail(400, "bad_request", "That request isn't right.");
  if (!body.success) return fail(400, "bad_request", "A password needs 4 to 64 characters.");

  const db = adminDb();
  const { count } = await db.from("pages").select("id", { count: "exact", head: true }).eq("diary_id", id.data).eq("user_id", user.id);
  if (body.data.public && !count) return fail(409, "not_assembled", "Make the storybook before you share it.");

  const on = body.data.public;
  const token = on ? randomBytes(16).toString("base64url") : null;
  const expires = on && body.data.days ? new Date(Date.now() + body.data.days * 86_400_000).toISOString() : null;
  const { data, error } = await db
    .from("diaries")
    .update({ is_public: on, share_token: token, share_expires_at: expires, updated_at: new Date().toISOString() })
    .eq("id", id.data)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();
  if (error) return fail(500, "db_error", "We couldn't change sharing. Try again.");
  if (!data) return fail(404, "not_found", "We couldn't find that trip.");

  // The row is the owner's (checked above), so its lock can be replaced.
  const locks = db.from("share_locks");
  const saved =
    on && body.data.password
      ? await locks.upsert({ diary_id: id.data, pass_hash: await hashPassword(body.data.password) }, { onConflict: "diary_id" })
      : await locks.delete().eq("diary_id", id.data);
  if (saved.error) {
    // Never leave a link open that was meant to need a password.
    await db.from("diaries").update({ is_public: false, share_token: null, share_expires_at: null }).eq("id", id.data).eq("user_id", user.id);
    return fail(500, "db_error", "We couldn't change sharing. Try again.");
  }
  return ok({ share: token ? { token, expiresAt: expires, locked: !!body.data.password } : null });
}
