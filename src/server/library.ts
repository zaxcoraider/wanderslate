import "server-only";

import { adminDb } from "./db";
import { countryOf, locationConfigured } from "./location";
import { presignView, smallKey, storageConfigured } from "./storage";
import type { LibraryTrip } from "@/lib/library";
import type { StoryStyle } from "@/lib/schemas";

type Row = {
  id: string;
  title: string;
  place_name: string;
  place_lat: number | null;
  place_lng: number | null;
  style: StoryStyle;
  status: LibraryTrip["status"];
  scene_count: number;
  favorite: boolean;
  walk: unknown;
  cover_photo_key: string | null;
  created_at: string;
  updated_at: string;
};

/**
 * Everything My trips shows, in two queries: the owner's trips, and their scenes' kept photos (for the "shot"
 * count and a cover for trips without a storybook yet). Covers are the small copies, signed for a short time.
 */
export async function loadLibrary(userId: string): Promise<LibraryTrip[]> {
  const db = adminDb();
  const { data, error } = await db
    .from("diaries")
    .select("id, title, place_name, place_lat, place_lng, style, status, scene_count, favorite, walk, cover_photo_key, created_at, updated_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as Row[];
  if (!rows.length) return [];

  const { data: scenes, error: e2 } = await db
    .from("scenes")
    .select("diary_id, order_index, kept_photo_id")
    .eq("user_id", userId)
    .in(
      "diary_id",
      rows.map((r) => r.id),
    )
    .not("kept_photo_id", "is", null)
    .order("order_index");
  if (e2) throw new Error(e2.message);
  const keptScenes = (scenes ?? []) as { diary_id: string; kept_photo_id: string }[];
  const keys = new Map<string, string>();
  if (keptScenes.length) {
    const { data: photos, error: e3 } = await db
      .from("photos")
      .select("id, s3_key")
      .eq("user_id", userId)
      .in(
        "id",
        keptScenes.map((s) => s.kept_photo_id),
      );
    if (e3) throw new Error(e3.message);
    for (const p of (photos ?? []) as { id: string; s3_key: string }[]) keys.set(p.id, p.s3_key);
  }
  const kept = new Map<string, string[]>();
  for (const s of keptScenes) {
    const key = keys.get(s.kept_photo_id);
    if (key) kept.set(s.diary_id, [...(kept.get(s.diary_id) ?? []), key]);
  }

  const countries = new Map<string, Promise<string | null>>();
  const country = (r: Row) => {
    if (!locationConfigured()) return Promise.resolve(null);
    const key = `${r.place_name}|${r.place_lat}|${r.place_lng}`;
    if (!countries.has(key))
      countries.set(
        key,
        countryOf(r.place_name, r.place_lng != null && r.place_lat != null ? [r.place_lng, r.place_lat] : null).catch(() => null),
      );
    return countries.get(key)!;
  };

  return Promise.all(
    rows.map(async (r) => {
      const photos = kept.get(r.id) ?? [];
      const coverKey = r.cover_photo_key ?? photos[0] ?? null;
      return {
        id: r.id,
        title: r.title,
        place: r.place_name,
        country: await country(r),
        position: r.place_lng != null && r.place_lat != null ? ([r.place_lng, r.place_lat] as [number, number]) : null,
        style: r.style,
        status: r.status,
        scenes: r.scene_count,
        shot: photos.length,
        favorite: r.favorite,
        walkSaved: r.status === "draft" && r.walk != null,
        cover: coverKey && storageConfigured() ? await presignView(smallKey(coverKey)).catch(() => null) : null,
        coverFull: coverKey && storageConfigured() ? await presignView(coverKey).catch(() => null) : null,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      };
    }),
  );
}
