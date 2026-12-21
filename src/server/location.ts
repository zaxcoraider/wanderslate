import "server-only";

import { createHash } from "node:crypto";
import { z } from "zod";
import { adminDb } from "./db";
import { dropStacked, fitMap, simplifyLine, MAP_SIZES, zoomFor2x, type MapShape } from "@/lib/map-fit";
import { looksTransliterated, ORGANISATION_NAME, STREET_NAME } from "@/lib/landmark-names";
import { memo } from "@/lib/memo";
import { CANDIDATE_LIMIT, CANDIDATE_RADIUS_M, LOCATION_REGION, LOCATION_TIMEOUT_MS } from "./config";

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

const suggestSchema = z.object({
  ResultItems: z
    .array(
      z.object({
        SuggestResultItemType: z.string(),
        Title: z.string(),
        Place: z
          .object({
            PlaceId: z.string(),
            PlaceType: z.string().optional(),
            Position: position.optional(),
            Address: z.object({ Label: z.string().optional() }).partial().optional(),
            Categories: z.array(z.object({ Id: z.string() })).optional(),
          })
          .optional(),
      }),
    )
    .default([]),
});

/** Place types that cover a whole country or region: a trip there starts near its main city. */
export const BROAD_PLACE_TYPES = new Set(["Country", "Region", "SubRegion"]);

/**
 * Search-box suggestions (Places v2 Suggest). Unlike geocode, which is built for addresses and turns
 * "Bali" into Paris or "Goa" into a town in the Philippines, Suggest knows places people travel to.
 */
export async function suggestPlaces(query: string): Promise<Place[]> {
  const data = await call("places", "suggest", { QueryText: query, MaxResults: 6, Language: "en", BiasPosition: [0, 20], AdditionalFeatures: ["Core"] }, suggestSchema);
  const places: Place[] = data.ResultItems.flatMap((r) =>
    r.SuggestResultItemType === "Place" && r.Place?.Position
      ? [
          {
            id: r.Place.PlaceId,
            name: r.Title.split(",")[0]!.trim(),
            address: r.Place.Address?.Label ?? r.Title,
            position: r.Place.Position as LngLat,
            category: r.Place.PlaceType,
          },
        ]
      : [],
  );
  // Some regions sit at their geographic middle ("Hong Kong SAR" is in the hills). If the results also
  // hold the region's own city ("Hong Kong, Hong Kong SAR"), start a walk there instead.
  for (const p of places) {
    if (!BROAD_PLACE_TYPES.has(p.category ?? "")) continue;
    const city = places.find((c) => c.category === "Locality" && c.address.toLowerCase().includes(p.name.toLowerCase()));
    if (city) p.position = city.position;
  }
  return places.slice(0, 5);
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

/**
 * Real landmark candidates around a point, best first. The AI may only choose from these.
 * One mixed search returns the 20 closest matches, which in old cities are mostly tour companies and
 * small plaques. So each kind of place is searched on its own, businesses are dropped, and the rest
 * are ranked: well-known kinds (castles, monuments, temples, museums) up, markers and "former site of" down.
 */
export async function nearbyLandmarks(center: LngLat, interest?:string): Promise<Place[]> {
  const searches = [...LANDMARK_SEARCHES] as string[];
  if(interest==="Views & walks") searches.splice(2,2,"park-recreation_area","landmark-attraction");
  if(interest==="Art & culture") searches.splice(1,2,"art_museum","history_museum");
  const results = await Promise.allSettled(
    searches.map((cat) =>
      call(
        "places",
        "search-nearby",
        { QueryPosition: center, QueryRadius: CANDIDATE_RADIUS_M, MaxResults: 20, Language: "en", Filter: { IncludeCategories: [cat] } },
        nearbySchema,
      ),
    ),
  );
  if (results.every((r) => r.status === "rejected")) throw (results[0] as PromiseRejectedResult).reason;

  const byName = new Map<string, Place & { score: number }>();
  for (const r of results) {
    if (r.status !== "fulfilled") continue;
    for (const item of r.value.ResultItems) {
      const cats = (item.Categories ?? []).map((c) => c.Id);
      if (isBusiness(item.Title, cats)) continue;
      const key = item.Title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
      const seen = byName.get(key);
      if (seen) {
        seen.score += 0.5; // found under several kinds: a stronger landmark
        continue;
      }
      byName.set(key, {
        id: item.PlaceId,
        name: item.Title,
        address: item.Address?.Label ?? item.Title,
        position: item.Position,
        distance: item.Distance,
        category: cats[0],
        score: landmarkScore(item.Title, cats, item.Distance),
      });
    }
  }
  // Places stacked on one stand-in point would make walks of "0 m" between far-apart landmarks.
  return withVariety(dropStacked([...byName.values()])).slice(0, CANDIDATE_LIMIT);
}

/** Best first, but each further place of the same kind (the third temple, the fourth mandir) ranks lower. */
function withVariety(scored: (Place & { score: number })[]): Place[] {
  const left = [...scored];
  const kinds = new Map<string, number>();
  const kindOf = (name: string) => name.match(FAMOUS_KIND)?.[1]?.toLowerCase() ?? "";
  const out: Place[] = [];
  while (left.length) {
    let best = 0;
    let bestScore = -Infinity;
    left.forEach((p, i) => {
      const k = kindOf(p.name);
      const s = p.score - (k ? Math.max(0, (kinds.get(k) ?? 0) - 1) * 1.5 : 0);
      if (s > bestScore) [best, bestScore] = [i, s];
    });
    const [pick] = left.splice(best, 1);
    const k = kindOf(pick!.name);
    if (k) kinds.set(k, (kinds.get(k) ?? 0) + 1);
    out.push({ id: pick!.id, name: pick!.name, address: pick!.address, position: pick!.position, distance: pick!.distance, category: pick!.category });
  }
  return out;
}

/** Searched one by one, so no kind crowds out the others. */
const LANDMARK_SEARCHES = ["historical_monument", "castle", "religious_place", "temple", "museum", "tourist_attraction"] as const;

const CATEGORY_WEIGHT: Record<string, number> = {
  castle: 4,
  historical_monument: 3,
  history_museum: 2.5,
  art_museum: 2.5,
  museum: 2,
  religious_place: 2,
  temple: 2,
  tourist_attraction: 2,
  "landmark-attraction": 1,
  "park-recreation_area": 1,
};
const BUSINESS_CATEGORIES = new Set([
  "travel_agent-ticketing", "training_and_development", "consumer_services", "hotel", "guest_house", "restaurant",
  "coffee_shop", "coffee-tea", "bar_or_pub", "rental_car_agency", "bookstore", "gift,_antique_and_art", "leisure",
  "government_or_community_facility", "sports_complex-stadium",
]);
const BUSINESS_NAME = /\b(tours?|travel|trip|guides?|guided|guia|sailing|rafting|cruises?|agency|private|edu|ministr(y|ies)|committee|fellowship|assembly|meeting room|int[eé]rim|recrutement|library|pillar|decorator|rental|shop|store|hotel|caf[eé]|caff[eè]|restaurant|bar|rage room|playground|retreat|experience|chamber|satsang|médium|medium|france|services?)\b/i;
const MARKER_NAME = /\b(former|site of|remains|ruins?|place of origin|explanation board|marker|plaque|birthplace|imperial visit|monument to|tomb of|grave)\b/i;
const FAMOUS_KIND = /\b(castle|palace|fort|temple|shrine|pagoda|cathedral|basilica|church|mosque|synagogue|gate|gateway|tower|bridge|terminus|museum|fountain|garden|park|market|square|piazza|place|plaza|monastery|abbey|memorial|mahal|mandir|masjid)\b/i;

function isBusiness(name: string, cats: string[]) {
  if (BUSINESS_NAME.test(name) || ORGANISATION_NAME.test(name)) return true;
  // A business that also calls itself an attraction (tour firms, shops): every category is a business one.
  const strong = cats.filter((c) => !BUSINESS_CATEGORIES.has(c) && c !== "landmark-attraction");
  return cats.length > 0 && strong.length === 0 && cats.some((c) => BUSINESS_CATEGORIES.has(c));
}

function landmarkScore(name: string, cats: string[], distanceM = 0) {
  let score = Math.max(0, ...cats.map((c) => CATEGORY_WEIGHT[c] ?? 0));
  score += cats.filter((c) => CATEGORY_WEIGHT[c]).length * 0.4;
  if (FAMOUS_KIND.test(name)) score += 1.5;
  if (MARKER_NAME.test(name)) score -= 3;
  if (!/[a-z]/i.test(name)) score -= 1; // no English name: harder for a visitor to find
  if (looksTransliterated(name)) score -= 3; // "Baoguo Si Xianggang Fojiao Wenhua Xiehui": an organisation, not a sight
  if (STREET_NAME.test(name)) score -= 3; // "Hennessy Road" filed as a religious place
  return score - distanceM / 2000; // nearer is a little better: it's a walk
}

/**
 * A traveller's own landmark search, limited to a circle around the trip so it can only find nearby places.
 * Uses Suggest (the key already allows it); the same query returns the same places, so a chosen ID can be
 * checked by searching again.
 */
export async function searchNear(query: string, center: LngLat, radiusM: number): Promise<Place[]> {
  const data = await call(
    "places",
    "suggest",
    { QueryText: query, MaxResults: 6, Language: "en", AdditionalFeatures: ["Core"], Filter: { Circle: { Center: center, Radius: radiusM } } },
    suggestSchema,
  );
  return data.ResultItems.flatMap((r) =>
    r.SuggestResultItemType === "Place" && r.Place?.Position
      ? [{ id: r.Place.PlaceId, name: r.Title.split(",")[0]!.trim(), address: r.Place.Address?.Label ?? r.Title, position: r.Place.Position as LngLat, category: r.Place.Categories?.[0]?.Id }]
      : [],
  ).slice(0, 5);
}

/** Straight-line metres between two points. */
export function metresBetween([a, b]: LngLat, [c, d]: LngLat) {
  const rad = Math.PI / 180;
  const h = Math.sin(((d - b) * rad) / 2) ** 2 + Math.cos(b * rad) * Math.cos(d * rad) * Math.sin(((c - a) * rad) / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, h)));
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
 * Shortest walk on real streets (pedestrian travel times) through the given stops, in their order's spirit:
 * the first stop is the start (pinned or the best guess), and a pinned last stop stays the finish.
 * Returns null when the service can't help, so the caller keeps its own estimate.
 */
export async function pinnedWalkingOrder<P extends { position: LngLat }>(
  stops: P[],
  endPinned: boolean,
): Promise<{ stops: P[]; distanceM?: number; durationS?: number } | null> {
  if (stops.length < 3) return null;
  const first = stops[0]!;
  const last = stops[stops.length - 1]!;
  const middle = endPinned ? stops.slice(1, -1) : stops.slice(1);
  const data = await call(
    "routes",
    "optimize-waypoints",
    {
      Origin: first.position,
      ...(endPinned ? { Destination: last.position } : {}),
      Waypoints: middle.map((p, i) => ({ Id: `w${i}`, Position: p.position })),
      TravelMode: "Pedestrian",
    },
    optimizeSchema,
  );
  const byId = new Map(middle.map((p, i) => [`w${i}`, p]));
  const ordered = data.OptimizedWaypoints.map((w) => (w.Id ? byId.get(w.Id) : undefined)).filter((p): p is P => Boolean(p));
  if (ordered.length !== middle.length) return null;
  return { stops: [first, ...ordered, ...(endPinned ? [last] : [])], distanceM: data.Distance, durationS: data.Duration };
}

/**
 * A static map image (PNG, 2x) centred and zoomed by fitMap, with the walking line drawn on it.
 * The numbered pins are drawn by the browser on top (same fitMap maths), so they stay large and readable.
 */
export async function staticRouteMap(points: LngLat[], shape: MapShape = "strip", street?: LngLat[] | null): Promise<ArrayBuffer> {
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
  // The walk along real streets when we have it (simplified to keep the request short), else straight lines.
  const line = street && street.length > 1 ? simplifyLine(street).map(([lng, lat]) => `${lng.toFixed(5)},${lat.toFixed(5)}`) : coords;
  if (points.length > 1) params.set("compact-overlay", `line:${line.join(",")};color=#1D2B3A;width=3`);
  const res = await fetch(`https://maps.geo.${LOCATION_REGION}.amazonaws.com/v2/static/map@2x?${params}`, {
    signal: AbortSignal.timeout(LOCATION_TIMEOUT_MS),
    cache: "no-store",
  });
  if (!res.ok || !res.headers.get("content-type")?.startsWith("image/")) throw new LocationError(`static map answered ${res.status}`);
  return res.arrayBuffer();
}

const routeSchema = z.object({
  Routes: z
    .array(
      z.object({
        Legs: z.array(z.object({ Geometry: z.object({ LineString: z.array(position).optional() }).partial().optional() })).default([]),
        Summary: z.object({ Distance: z.number().optional(), Duration: z.number().optional() }).partial().optional(),
      }),
    )
    .default([]),
});

type WalkRoute = { path: LngLat[]; distanceM?: number; durationS?: number };

// Street paths are cached for 30 days per set of stops (ai_cache, kind "path"): reopening a walk doesn't pay again.
const pathHash = (stops: LngLat[]) =>
  createHash("sha256").update(JSON.stringify(["path", Math.floor(Date.now() / (30 * 24 * 3600 * 1000)), stops])).digest("hex");

/** The cached street path through these stops, if one was fetched this month (free: no Amazon Location call). */
export async function cachedWalkingPath(stops: LngLat[]): Promise<WalkRoute | null> {
  if (stops.length < 2) return null;
  const { data } = await adminDb().from("ai_cache").select("response_json").eq("hash", pathHash(stops)).maybeSingle();
  return data ? (data as { response_json: WalkRoute }).response_json : null;
}

/** The walking path along real streets through the stops, in order ([lng, lat] points), or null. Cached, then stored for reuse. */
export async function walkingPath(stops: LngLat[]): Promise<WalkRoute | null> {
  if (stops.length < 2) return null;
  const cached = await cachedWalkingPath(stops).catch(() => null);
  if (cached) return cached;
  const route = await streetRoute(stops);
  if (route) await adminDb().from("ai_cache").upsert({ hash: pathHash(stops), kind: "path", model_id: "amazon-location", response_json: route }, { onConflict: "hash" });
  return route;
}

async function streetRoute(stops: LngLat[]): Promise<WalkRoute | null> {
  const data = await call(
    "routes",
    "routes",
    {
      Origin: stops[0],
      Destination: stops[stops.length - 1],
      ...(stops.length > 2 ? { Waypoints: stops.slice(1, -1).map((Position) => ({ Position, PassThrough: false })) } : {}),
      TravelMode: "Pedestrian",
      LegGeometryFormat: "Simple",
    },
    routeSchema,
  );
  const route = data.Routes[0];
  const path = (route?.Legs ?? []).flatMap((l) => (l.Geometry?.LineString ?? []) as LngLat[]);
  return path.length >= 2 ? { path, distanceM: route?.Summary?.Distance, durationS: route?.Summary?.Duration } : null;
}

const hoursSchema = z.object({ OpeningHours: z.array(z.object({ Display: z.array(z.string().max(120)).max(10).optional() })).optional() });

/**
 * A place's opening hours as Amazon Location lists them ("Mon-Fri: 09:30 - 18:00", local time), or null when it
 * has none. Cached for a week per place (ai_cache, kind "hours"), so each stop is looked up at most weekly.
 */
export async function placeHours(placeId: string): Promise<string[] | null> {
  const week = Math.floor(Date.now() / (7 * 24 * 3600 * 1000));
  const hash = createHash("sha256").update(JSON.stringify(["hours", week, placeId])).digest("hex");
  const db = adminDb();
  const { data: hit } = await db.from("ai_cache").select("response_json").eq("hash", hash).maybeSingle();
  if (hit) return ((hit as { response_json: { hours: string[] | null } }).response_json?.hours ?? null);
  const url = `https://places.geo.${LOCATION_REGION}.amazonaws.com/v2/place/${encodeURIComponent(placeId)}?key=${encodeURIComponent(key())}&additional-features=Contact&language=en`;
  const res = await fetch(url, { signal: AbortSignal.timeout(LOCATION_TIMEOUT_MS), cache: "no-store" });
  if (!res.ok) throw new LocationError(`places/place answered ${res.status}`);
  const parsed = hoursSchema.safeParse(await res.json());
  const lines = parsed.success ? (parsed.data.OpeningHours ?? []).flatMap((h) => h.Display ?? []).slice(0, 6) : [];
  const hours = lines.length ? lines : null;
  await db.from("ai_cache").upsert({ hash, kind: "hours", model_id: "amazon-location", response_json: { hours } }, { onConflict: "hash" });
  return hours;
}

const countrySchema = z.object({
  ResultItems: z.array(z.object({ Address: z.object({ Country: z.object({ Name: z.string().max(80) }).partial().optional() }).partial().optional() })).default([]),
});

/** The country a trip's place is in ("Hong Kong SAR" → "Hong Kong"), cached for good per place (ai_cache, kind "country"). */
const countries = memo<string | null>();

export async function countryOf(place: string, position: LngLat | null): Promise<string | null> {
  const hash = createHash("sha256").update(JSON.stringify(["country", place.toLowerCase(), position?.map((n) => Math.round(n * 10) / 10)])).digest("hex");
  if (countries.has(hash)) return countries.get(hash)!;
  const db = adminDb();
  const { data: hit } = await db.from("ai_cache").select("response_json").eq("hash", hash).maybeSingle();
  if (hit) return countries.set(hash, (hit as { response_json: { country: string | null } }).response_json?.country ?? null);
  const data = await call(
    "places",
    "geocode",
    { QueryText: place, MaxResults: 1, Language: "en", ...(position ? { BiasPosition: position } : {}) },
    countrySchema,
  );
  const country = data.ResultItems[0]?.Address?.Country?.Name ?? null;
  await db.from("ai_cache").upsert({ hash, kind: "country", model_id: "amazon-location", response_json: { country } }, { onConflict: "hash" });
  return countries.set(hash, country);
}
