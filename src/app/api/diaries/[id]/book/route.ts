import { z } from "zod";
import { getServerUser } from "@/server/auth";
import { bookIsStale, loadBook } from "@/server/book";
import { adminDb } from "@/server/db";
import { fail, ok } from "@/server/http";

export const dynamic = "force-dynamic";

// GET /api/diaries/:id/book → the owner's assembled storybook (null if not assembled yet), whether newer photos
// are missing from it (stale), and share state.
export async function GET(_request: Request, ctx: RouteContext<"/api/diaries/[id]/book">) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Your session ended. Reload the page to carry on.");
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return fail(400, "bad_request", "That trip link isn't right.");

  const { data: diary, error } = await adminDb().from("diaries").select("id, share_token, is_public").eq("id", id.data).eq("user_id", user.id).maybeSingle();
  if (error) return fail(500, "db_error", "We couldn't load that trip. Try again.");
  if (!diary) return fail(404, "not_found", "We couldn't find that trip.");
  const d = diary as { id: string; share_token: string | null; is_public: boolean };

  const [book, stale] = await Promise.all([loadBook(d.id, `/api/diaries/${d.id}/map`, true), bookIsStale(user.id, d.id).catch(() => false)]);
  return ok({ book, stale: !!book && stale, share: d.is_public && d.share_token ? { token: d.share_token } : null });
}
