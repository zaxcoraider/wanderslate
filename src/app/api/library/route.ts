import { getServerUser } from "@/server/auth";
import { fail, ok } from "@/server/http";
import { loadLibrary } from "@/server/library";

export const dynamic = "force-dynamic";

// GET /api/library → the signed-in traveller's trips for My trips (covers, progress, countries). Own trips only.
export async function GET() {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Your session ended. Reload the page to carry on.");
  try {
    return ok({ trips: await loadLibrary(user.id) });
  } catch (err) {
    console.error("library failed", err);
    return fail(503, "db_error", "We couldn't load your trips. Try again in a moment.");
  }
}
