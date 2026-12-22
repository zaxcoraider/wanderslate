import { allRows } from "@/server/account";
import { getServerUser } from "@/server/auth";
import { fail, ok } from "@/server/http";
import { presignView, storageConfigured } from "@/server/storage";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Owned = Record<string, unknown> & { id: string };

// GET /api/account/export → everything this person made, with one-hour links to their full photos. The browser
// packs it into a zip (lib/account.ts), so photos never pass through the web server.
export async function GET() {
  const user = await getServerUser();
  if (!user) return fail(401, "signed_out", "Your session ended. Sign in again to carry on.");
  try {
    const [trips, scenes, photos, notes, pages] = await Promise.all([
      allRows<Owned>("diaries", "id, title, place_name, place_lat, place_lng, style, status, favorite, preferences, walk, book_edits, cover_quote, created_at, updated_at", user.id),
      allRows<Owned>("scenes", "*", user.id),
      allRows<Owned & { s3_key: string }>("photos", "id, scene_id, s3_key, kind, width, height, created_at", user.id),
      allRows<Owned>("director_notes", "*", user.id),
      allRows<Owned>("pages", "id, diary_id, order_index, kind, layout, content_json", user.id),
    ]);
    const linked = await Promise.all(
      photos.map(async ({ s3_key, ...p }) => ({ ...p, url: storageConfigured() ? await presignView(s3_key) : null })),
    );
    const own = (rows: Owned[]) => rows.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => k !== "user_id")));
    return ok({ trips, scenes: own(scenes), photos: linked, notes: own(notes), pages });
  } catch (err) {
    console.error("export failed", err);
    return fail(503, "export_failed", "We couldn't gather your trips. Try again in a moment.");
  }
}
