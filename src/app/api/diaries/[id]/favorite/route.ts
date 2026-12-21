import { z } from "zod";
import { getServerUser } from "@/server/auth";
import { adminDb } from "@/server/db";
import { fail, ok } from "@/server/http";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ favorite: z.boolean() });

// POST /api/diaries/:id/favorite {favorite} → star or unstar the owner's trip.
export async function POST(request: Request, ctx: RouteContext<"/api/diaries/[id]/favorite">) {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Your session ended. Reload the page to carry on.");
  const id = z.uuid().safeParse((await ctx.params).id);
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!id.success || !body.success) return fail(400, "bad_request", "That request isn't right.");
  const { data, error } = await adminDb()
    .from("diaries")
    .update({ favorite: body.data.favorite })
    .eq("id", id.data)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();
  if (error) return fail(503, "db_error", "Couldn't save that. Try again.");
  if (!data) return fail(404, "not_found", "We couldn't find that trip.");
  return ok({ favorite: body.data.favorite });
}
