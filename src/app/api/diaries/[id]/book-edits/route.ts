import { z } from "zod";
import { getServerUser } from "@/server/auth";
import { adminDb } from "@/server/db";
import { fail, ok } from "@/server/http";
import { bookEditsSchema, readEdits, tidyEdits } from "@/lib/book-edits";

export const dynamic = "force-dynamic";

async function owned(ctx: RouteContext<"/api/diaries/[id]/book-edits">) {
  const user = await getServerUser();
  if (!user) return { error: fail(401, "signed_out", "Your session ended. Reload the page to carry on.") };
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return { error: fail(400, "bad_request", "That trip link isn't right.") };
  const { data, error } = await adminDb().from("diaries").select("id, book_edits").eq("id", id.data).eq("user_id", user.id).maybeSingle();
  if (error) return { error: fail(500, "db_error", "We couldn't load that trip. Try again.") };
  if (!data) return { error: fail(404, "not_found", "We couldn't find that trip.") };
  return { user, diary: data as { id: string; book_edits: unknown } };
}

// GET /api/diaries/:id/book-edits → the owner's storybook edits ({} when none).
export async function GET(_request: Request, ctx: RouteContext<"/api/diaries/[id]/book-edits">) {
  const r = await owned(ctx);
  if ("error" in r) return r.error;
  return ok({ edits: readEdits(r.diary.book_edits) });
}

// PUT /api/diaries/:id/book-edits {edits} → replaces the owner's edits. Empty boxes go back to the generated text.
export async function PUT(request: Request, ctx: RouteContext<"/api/diaries/[id]/book-edits">) {
  const r = await owned(ctx);
  if ("error" in r) return r.error;
  const body = await request.json().catch(() => null);
  const parsed = bookEditsSchema.safeParse(body?.edits);
  if (!parsed.success) return fail(400, "bad_request", "Some of your changes are too long. Shorten them and save again.");
  const edits = tidyEdits(parsed.data);
  const { error } = await adminDb()
    .from("diaries")
    .update({ book_edits: Object.keys(edits).length ? edits : null })
    .eq("id", r.diary.id)
    .eq("user_id", r.user.id);
  if (error) return fail(500, "db_error", "We couldn't save your changes. Try again.");
  return ok({ edits });
}
