import "server-only";

import { z } from "zod";
import { fitMap, MAP_SIZES, zoomFor2x, type MapShape } from "@/lib/map-fit";
import { CANDIDATE_LIMIT, CANDIDATE_RADIUS_M, LANDMARK_CATEGORIES, LOCATION_REGION, LOCATION_TIMEOUT_MS } from "./config";

// Amazon Location Service (Places v2 + Routes v2) through its REST API with a restricted
// API key (LOCATION_API_KEY, an Amplify secret). The key can only geocode, search nearby,
// optimize waypoints and draw static maps, so it needs no IAM permissions on the app role.

export type LngLat = [number, number];
export type Place = { id: string; name: string; address: string; position: LngLat; category?: string; distance?: number };

export class LocationError extends Error {}

function key() {
  const k = process.env.LOCATION_API_KEY;
  if (!k) throw new LocationError("LOCATION_API_KEY is not set");
  return k;
}

export function locationConfigured() {
  return Boolean(process.env.LOCATION_API_KEY);
}

async function call<T>(service: "places" | "routes", path: string, body: unknown, schema: z.ZodType<T>): Promise<T> {
  const url = `https://${service}.geo.${LOCATION_REGION}.amazonaws.com/v2/${path}?key=${encodeURIComponent(key())}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(LOCATION_TIMEOUT_MS),
    cache: "no-store",
  });
  if (!res.ok) throw new LocationError(`${service}/${path} answered ${res.status}`);
  const parsed = schema.safeParse(await res.json());
  if (!parsed.success) throw new LocationError(`${service}/${path} returned an unexpected shape`);
  return parsed.data;
}

const position = z.tuple([z.number(), z.number()]);

const geocodeSchema = z.object({
  ResultItems: z
    .array(
      z.object({
        PlaceId: z.string(),
        Title: z.string(),
        PlaceType: z.string().optional(),
        Position: position.optional(),
        Address: z.object({ Label: z.string().optional() }).partial().optional(),
      }),
    )
    .default([]),
});

/** Free-text place lookup for the place picker. Works worldwide without a bias position. */
export async function geocode(query: string): Promise<Place[]> {
  const data = await call("places", "geocode", { QueryText: query, MaxResults: 5, Language: "en" }, geocodeSchema);
  return data.ResultItems.filter((r) => r.Position).map((r) => ({
    id: r.PlaceId,
    name: r.Title.split(",")[0]!.trim(),
    address: r.Address?.Label ?? r.Title,
    position: r.Position as LngLat,
    category: r.PlaceType,
  }));
}

const nearbySchema = z.object({
  ResultItems: z
    .array(
      z.object({
        PlaceId: z.string(),
        Title: z.string(),
        Position: position,
        Distance: z.number().optional(),
        Address: z.object({ Label: z.string().optional() }).partial().optional(),
        Categories: z.array(z.object({ Id: z.string() })).optional(),
      }),
    )
    .default([]),
});

/** Real landmark candidates around a point. The AI may only choose from these. */
export async function nearbyLandmarks(center: LngLat): Promise<Place[]> {
  const data = await call(
    "places",
    "search-nearby",
    {
      QueryPosition: center,
      QueryRadius: CANDIDATE_RADIUS_M,
      MaxResults: CANDIDATE_LIMIT,
      Language: "en",
      Filter: { IncludeCategories: LANDMARK_CATEGORIES },
    },
    nearbySchema,
  );
  // Drop duplicates by name (the same monument often appears twice).
  const seen = new Set<string>();
  return data.ResultItems.filter((r) => {
    const k = r.Title.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  }).map((r) => ({
    id: r.PlaceId,
    name: r.Title,
    address: r.Address?.Label ?? r.Title,
    position: r.Position,
    distance: r.Distance,
    category: r.Categories?.[0]?.Id,
  }));
}

const optimizeSchema = z.object({
  OptimizedWaypoints: z.array(z.object({ Id: z.string().optional() })).default([]),
  Distance: z.number().optional(),
  Duration: z.number().optional(),
});

/** Walking order for the chosen places, starting from the first one. Falls back to the given order. */
export async function walkingOrder(places: Place[]): Promise<{ places: Place[]; distanceM?: number; durationS?: number }> {
  if (places.length < 3) return { places };
  const [first, ...rest] = places;
  const data = await call(
    "routes",
    "optimize-waypoints",
    {
      Origin: first!.position,
      Waypoints: rest.map((p, i) => ({ Id: `w${i}`, Position: p.position })),
      TravelMode: "Pedestrian",
    },
    optimizeSchema,
  );
  const byId = new Map<string, Place>(rest.map((p, i) => [`w${i}`, p]));
  const ordered = data.OptimizedWaypoints.map((w) => (w.Id ? byId.get(w.Id) : undefined)).filter((p): p is Place => Boolean(p));
  if (ordered.length !== rest.length) return { places };
  return { places: [first!, ...ordered], distanceM: data.Distance, durationS: data.Duration };
}

/**
 * A static map image (PNG, 2x) centred and zoomed by fitMap, with the walking line drawn on it.
 * The numbered pins are drawn by the browser on top (same fitMap maths), so they stay large and readable.
 */
export async function staticRouteMap(points: LngLat[], shape: MapShape = "strip"): Promise<ArrayBuffer> {
  const [w, h] = MAP_SIZES[shape];
  const fit = fitMap(points, w, h);
  const coords = points.map(([lng, lat]) => `${lng.toFixed(5)},${lat.toFixed(5)}`);
  const params = new URLSearchParams({
    key: key(),
    style: "Standard",
    width: String(w),
    height: String(h),
    pois: "Disabled",
    center: `${fit.center[0].toFixed(6)},${fit.center[1].toFixed(6)}`,
    zoom: String(zoomFor2x(fit.zoom)),
  });
  if (points.length > 1) params.set("compact-overlay", `line:${coords.join(",")};color=#1D2B3A;width=3`);
  const res = await fetch(`https://maps.geo.${LOCATION_REGION}.amazonaws.com/v2/static/map@2x?${params}`, {
    signal: AbortSignal.timeout(LOCATION_TIMEOUT_MS),
    cache: "no-store",
  });
  if (!res.ok || !res.headers.get("content-type")?.startsWith("image/")) throw new LocationError(`static map answered ${res.status}`);
  return res.arrayBuffer();
}
