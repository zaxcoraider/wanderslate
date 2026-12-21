import { z } from "zod";
import { getServerUser } from "@/server/auth";
import { assembleBook } from "@/server/book";
import { fail, ok } from "@/server/http";
import { checkLimit, recordUsage, claimDiary, releaseDiary } from "@/server/limits";
import { storageConfigured } from "@/server/storage";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const MESSAGES: Record<string, [number, string]> = {
  not_found: [404, "We couldn't find that trip."],
  no_scenes: [409, "Write the script first, then shoot your scenes."],
  no_photos: [409, "Choose “Use this take” on at least one photo first."],
  db_error: [500, "We couldn't save the storybook pages. Try again."],
};

// POST /api/diaries/:id/assemble → builds the storybook pages from the script and the kept takes.
// Signed in → owns the diary → AI captions within limits (else ready-made captions).
export async function POST(_request: Request, ctx: RouteContext<"/api/diaries/[id]/assemble">) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Your session ended. Reload the page to carry on.");
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return fail(400, "bad_request", "That trip link isn't right.");
  if (!storageConfigured()) return fail(503, "storage_off", "Photos aren't switched on yet. Try again later.");

  // One storybook build at a time per trip (two tabs, a double tap): the second waits instead of paying twice.
  if (!(await claimDiary(id.data, user.id))) return fail(409, "busy", "Your storybook is already being made. Give it a moment, then reload.");
  const limit = await checkLimit(user.id, "assemble");
  const result = await assembleBook(user.id, id.data, limit.ok).finally(() => releaseDiary(id.data, user.id).catch(() => undefined));
  if ("error" in result) {
    const [status, message] = MESSAGES[result.error] ?? MESSAGES.db_error!;
    return fail(status, result.error, message);
  }
  if (result.source === "ai") await recordUsage(user.id, "assemble", result.costEstimate).catch(() => undefined);
  return ok({ pages: result.pages, source: result.source, notice: limit.ok ? null : limit.message });
}
