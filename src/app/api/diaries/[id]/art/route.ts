import { z } from "zod";
import { artStatus, makeNextArt } from "@/server/art";
import { getServerUser } from "@/server/auth";
import { fail, ok } from "@/server/http";
import { storageConfigured } from "@/server/storage";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function access(ctx: RouteContext<"/api/diaries/[id]/art">) {
  const user = await getServerUser();
  if (!user) return { error: fail(401, "signed_out", "Your session ended. Reload the page to carry on.") };
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return { error: fail(400, "bad_request", "That trip link isn't right.") };
  if (!storageConfigured()) return { error: fail(503, "storage_off", "Storage isn't switched on yet. Try again later.") };
  return { userId: user.id, diaryId: id.data };
}

// GET /api/diaries/:id/art → how many of the trip's pictures are ready.
export async function GET(_request: Request, ctx: RouteContext<"/api/diaries/[id]/art">) {
  const a = await access(ctx);
  if ("error" in a) return a.error;
  const status = await artStatus(a.userId, a.diaryId);
  if (!status) return fail(404, "not_found", "We couldn't find that trip.");
  return ok(status);
}

// POST /api/diaries/:id/art → makes the next missing picture (cover, page frame or a sticker).
// The page calls it again until `done`. Reused art costs nothing; new art counts against the daily limit.
export async function POST(_request: Request, ctx: RouteContext<"/api/diaries/[id]/art">) {
  const a = await access(ctx);
  if ("error" in a) return a.error;
  const progress = await makeNextArt(a.userId, a.diaryId);
  if (!progress) return fail(404, "not_found", "We couldn't find that trip.");
  return ok(progress);
}
