import { z } from "zod";
import { getServerUser } from "@/server/auth";
import { bookIsStale, loadBook } from "@/server/book";
import { adminDb } from "@/server/db";
import { fail, ok } from "@/server/http";

export const dynamic = "force-dynamic";

// GET /api/diaries/:id/book → the owner's assembled storybook (null if not assembled yet), whether newer photos
// are missing from it (stale), and share state (link, when it ends, whether it needs a password).
export async function GET(_request: Request, ctx: RouteContext<"/api/diaries/[id]/book">) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Your session ended. Reload the page to carry on.");
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return fail(400, "bad_request", "That trip link isn't right.");

  const db = adminDb();
  const { data: diary, error } = await db.from("diaries").select("id, share_token, is_public, share_expires_at").eq("id", id.data).eq("user_id", user.id).maybeSingle();
  if (error) return fail(500, "db_error", "We couldn't load that trip. Try again.");
  if (!diary) return fail(404, "not_found", "We couldn't find that trip.");
  const d = diary as { id: string; share_token: string | null; is_public: boolean; share_expires_at: string | null };

  const [book, stale, lock] = await Promise.all([
    loadBook(d.id, `/api/diaries/${d.id}/map`, true),
    bookIsStale(user.id, d.id).catch(() => false),
    d.is_public ? db.from("share_locks").select("diary_id").eq("diary_id", d.id).maybeSingle() : null,
  ]);
  const share = d.is_public && d.share_token ? { token: d.share_token, expiresAt: d.share_expires_at, locked: !!lock?.data } : null;
  return ok({ book, stale: !!book && stale, share });
}
