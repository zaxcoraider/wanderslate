// Where the traveller is in a trip: which scene is next, what is left, and scenes they chose to skip.
// Pure helpers (plus a tiny localStorage store for skips) shared by the storyboard and the shooting screen.

export type ProgressScene = {
  id: string;
  order_index: number;
  status: "todo" | "shot" | "approved";
  kept_photo_id?: string | null;
  landmark_lat: number | null;
  landmark_lng: number | null;
};

/** Ten minutes per photo, the same allowance as the walk planner. */
export const SHOOT_MIN = 10;

// Same rough street allowance as the planner: straight line + 30%, 70 m a minute.
function metres(a: ProgressScene, b: ProgressScene) {
  const rad = Math.PI / 180;
  const [y, x, v, u] = [a.landmark_lat!, a.landmark_lng!, b.landmark_lat!, b.landmark_lng!];
  const h = Math.sin(((v - y) * rad) / 2) ** 2 + Math.cos(y * rad) * Math.cos(v * rad) * Math.sin(((u - x) * rad) / 2) ** 2;
  return 1.3 * 12742000 * Math.asin(Math.sqrt(Math.min(1, h)));
}

const located = (s: ProgressScene) => s.landmark_lat != null && s.landmark_lng != null;

/** The walk from one scene to another, or null when either has no map position. */
export function walkBetween(a: ProgressScene | undefined, b: ProgressScene | undefined) {
  if (!a || !b || !located(a) || !located(b)) return null;
  const m = metres(a, b);
  return { metres: m, minutes: Math.max(1, Math.ceil(m / 70)) };
}

export function distanceLabel(m: number) {
  if (m < 40) return "a few steps";
  return m < 1000 ? Math.round(m / 10) * 10 + " m" : (m / 1000).toFixed(1) + " km";
}

/** Done = a take is kept, or the traveller skipped it. A shot that isn't kept yet still needs them. */
export function isDone(s: ProgressScene, skipped: ReadonlySet<string>) {
  return !!s.kept_photo_id || skipped.has(s.id);
}

/** The first scene, in walking order, that still needs the traveller. Null when everything is done. */
export function nextScene<T extends ProgressScene>(scenes: T[], skipped: ReadonlySet<string>): T | null {
  return [...scenes].sort((a, b) => a.order_index - b.order_index).find((s) => !isDone(s, skipped)) ?? null;
}

/** What is left: scenes still to do, walking between them in order, and shooting time. */
export function remaining(scenes: ProgressScene[], skipped: ReadonlySet<string>) {
  const left = [...scenes].sort((a, b) => a.order_index - b.order_index).filter((s) => !isDone(s, skipped));
  const walk = left.slice(1).reduce((sum, s, i) => sum + (walkBetween(left[i], s)?.minutes ?? 0), 0);
  const shoot = left.length * SHOOT_MIN;
  return { scenes: left.length, walk, shoot, total: walk + shoot };
}

// Skips live on this phone only: the storybook already shows a drawn page for any scene without a photo,
// so a skip never has to touch the trip itself and can be undone at any time.
const skipKey = (tripId: string) => "wanderslate:skipped:" + tripId;

export function readSkipped(tripId: string): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(skipKey(tripId)) ?? "[]");
    return new Set(Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string").slice(0, 50) : []);
  } catch {
    return new Set();
  }
}

export function writeSkipped(tripId: string, ids: ReadonlySet<string>) {
  try {
    if (ids.size) localStorage.setItem(skipKey(tripId), JSON.stringify([...ids]));
    else localStorage.removeItem(skipKey(tripId));
  } catch {}
}

/** "~290 m", "~1.3 km", or "a few steps" for next-door stops. */
export function aboutDistance(m: number) {
  return m < 40 ? "a few steps" : "~" + distanceLabel(m);
}
