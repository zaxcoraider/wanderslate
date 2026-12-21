import "server-only";

import { aiSpentThisMonth } from "./limits";
import { AI_MONTHLY_CAP_USD } from "./config";
import { createHash } from "node:crypto";
import { adminDb } from "./db";
import { fail } from "./http";
import type { MapShape } from "@/lib/map-fit";
import { locationConfigured, staticRouteMap, walkingPath, type LngLat } from "./location";
import { putObject, readObject, storageConfigured } from "./storage";

/**
 * Same stops + same shape = same picture, so each map is drawn once and kept in S3 (maps/).
 * A shared link opened many times costs S3 reads, not new Amazon Location calls.
 */
export async function cachedMap(points: LngLat[], shape: MapShape): Promise<Uint8Array> {
  const cache = storageConfigured();
  const key = `maps/${createHash("sha256")
    .update(JSON.stringify({ v: 2, shape, points }))
    .digest("hex")
    .slice(0, 32)}.png`;
  try {
    if (cache) return await readObject(key);
  } catch {
    // not drawn yet
  }
  if ((await aiSpentThisMonth()) >= AI_MONTHLY_CAP_USD) throw new Error("Map budget reached");
  // Real streets for the line (one routing call per new map; the picture is cached after that).
  const street = points.length > 1 ? await walkingPath(points).then((r) => r?.path ?? null).catch(() => null) : null;
  const png = new Uint8Array(await staticRouteMap(points, shape, street));
  if (cache) await putObject(key, png, "image/png").catch((err) => console.error("map cache write failed", err));
  return png;
}

/** PNG response of a diary's stops in walking order. Callers check access first (owner or share link). */
export async function routeMapResponse(diaryId: string, cache: string, shape: MapShape = "strip"): Promise<Response> {
  if (!locationConfigured()) return fail(503, "maps_off", "Maps aren't switched on yet.");
  const { data, error } = await adminDb().from("scenes").select("landmark_lat, landmark_lng").eq("diary_id", diaryId).order("order_index");
  if (error) return fail(500, "db_error", "We couldn't load the map.");
  const points = ((data ?? []) as { landmark_lat: number | null; landmark_lng: number | null }[])
    .filter((s) => s.landmark_lat != null && s.landmark_lng != null)
    .map((s) => [s.landmark_lng, s.landmark_lat] as LngLat);
  if (points.length === 0) return fail(404, "no_points", "This trip has no map locations.");
  try {
    const png = await cachedMap(points, shape);
    return new Response(Buffer.from(png), { headers: { "content-type": "image/png", "cache-control": cache } });
  } catch (err) {
    console.error("map failed", err);
    return fail(502, "maps_error", "The map didn't load.");
  }
}

/** Reads ?shape=page|strip from a map request (strip by default). */
export function mapShape(request: Request): MapShape {
  return new URL(request.url).searchParams.get("shape") === "page" ? "page" : "strip";
}
