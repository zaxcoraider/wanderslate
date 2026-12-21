import { z } from "zod";

export const MODES = ["Solo", "Couple", "Friends", "Family", "Creator"] as const;
export const ROLES = ["Detective", "Lookout", "Witness", "Photographer", "Guide", "Messenger", "Explorer", "Navigator"] as const;
export const INTERESTS = ["Highlights", "Views & walks", "Art & culture", "History"] as const;
export const DURATIONS = [60, 90, 120, 180] as const;
export const DISTANCES = [1, 2, 3, 5] as const;
/** A trip can span a few days: time and walking limits are per day. */
export const DAYS = [1, 2, 3] as const;

export const preferenceSchema = z
  .object({
    mode: z.enum(MODES),
    cast: z
      .array(z.object({ name: z.string().trim().max(24), role: z.enum(ROLES) }))
      .min(1)
      .max(6),
    interest: z.enum(INTERESTS),
    minutes: z.union(DURATIONS.map((n) => z.literal(n))),
    km: z.union(DISTANCES.map((n) => z.literal(n))),
    days: z.union(DAYS.map((n) => z.literal(n))).optional(),
  })
  .refine((p) => p.cast.length === partySize(p.mode, p.cast.length), "Check the number of travellers.");
export type Preferences = z.infer<typeof preferenceSchema>;
export function partySize(mode: (typeof MODES)[number], size: number) {
  if (mode === "Solo" || mode === "Creator") return 1;
  if (mode === "Couple") return 2;
  return Math.max(2, Math.min(size, 6));
}
/** A name safe to put in a prompt: letters, spaces, apostrophes, dots and hyphens only. */
export function castName(name: string) {
  return name.replace(/[^\p{L}\p{M} '.-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 24);
}
/**
 * Puts the owner's nicknames into shot-card text on their own screen: "The Detective points" becomes
 * "Asha the Detective points". The script writer only ever sees roles. A role used twice stays unnamed.
 */
export function withNames(text: string | null, cast: Preferences["cast"] | undefined): string | null {
  if (!text || !cast) return text;
  let out = text;
  for (const c of cast) {
    const name = castName(c.name);
    if (!name || cast.filter((x) => x.role === c.role).length > 1) continue;
    out = out.replace(new RegExp("\\bthe " + c.role + "\\b", "gi"), (m) => name + " " + m.toLowerCase().replace(c.role.toLowerCase(), c.role));
  }
  return out;
}
export function makeCast(n: number, old: Preferences["cast"] = []) {
  return Array.from({ length: n }, (_, i) => old[i] ?? { name: "", role: ROLES[i]! });
}
export const DEFAULT_PLAN: Preferences = { mode: "Solo", cast: makeCast(1), interest: "Highlights", minutes: 120, km: 3 };
export function readPlan(value: unknown) {
  return preferenceSchema.safeParse(value).data ?? null;
}

export const stopSchema = z.object({
  id: z.string().min(1).max(1024),
  name: z.string().min(1).max(500),
  address: z.string().max(1000),
  position: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
  category: z.string().optional(),
  distance: z.number().optional(),
});
export const scoutSchema = z.array(stopSchema).max(30);
export type Stop = z.infer<typeof stopSchema>;

/** The browser may choose and order IDs, never supply landmark names or positions. */
export function selectedStops(pool: Stop[], ids: string[], count: number): Stop[] | null {
  if (ids.length !== count || new Set(ids).size !== count) return null;
  const byId = new Map(pool.map((p) => [p.id, p]));
  const route = ids.map((id) => byId.get(id));
  return route.every((p): p is Stop => !!p) ? route : null;
}

// A rough preview before navigation. Allow 30% for street layout, 70 m/min and ten minutes per photo.
function leg(a: Stop, b: Stop) {
  const [x, y] = a.position,
    [u, v] = b.position;
  const rad = Math.PI / 180;
  const h = Math.sin(((v - y) * rad) / 2) ** 2 + Math.cos(y * rad) * Math.cos(v * rad) * Math.sin(((u - x) * rad) / 2) ** 2;
  return 1.3 * 12742000 * Math.asin(Math.sqrt(Math.min(1, h)));
}
export function estimate(stops: Stop[]) {
  const metres = stops.slice(1).reduce((sum, p, i) => sum + leg(stops[i]!, p), 0);
  const walk = Math.ceil(metres / 70);
  return { metres, walk, minutes: walk + stops.length * 10 };
}

/** Each leg between neighbouring stops: rough metres and walking minutes (same allowance as estimate). */
export function legs(stops: Stop[]) {
  return stops.slice(1).map((p, i) => {
    const metres = leg(stops[i]!, p);
    return { metres, minutes: Math.max(1, Math.ceil(metres / 70)) };
  });
}

/**
 * Where to take a break: after the stop at which roughly every `every` minutes of walking + shooting have passed
 * (never after the last stop). `legMinutes[i]` is the walk from stop i to stop i+1.
 */
export function breakAfter(legMinutes: number[], shootMinutes = 10, every = 75): number[] {
  const out: number[] = [];
  let since = 0;
  for (let i = 0; i < legMinutes.length; i++) {
    since += shootMinutes + legMinutes[i]!;
    if (since >= every) {
      out.push(i);
      since = 0;
    }
  }
  return out;
}

/** Which ends of the walk the traveller pinned in place. */
export type Ends = { start?: boolean; end?: boolean };

/**
 * Shortest open walk through up to eight stops. Subsets keep work bounded even on a phone.
 * A pinned start stays first and a pinned end stays last; the stops between are reordered.
 */
export function shorterWalk(stops: Stop[], ends: Ends = {}) {
  const n = stops.length;
  if (n < 3 || n > 8 || (n === 3 && ends.start && ends.end)) return stops;
  const last = n - 1;
  const paths = new Map<number, { cost: number; order: number[] }>();
  for (let mask = 1; mask < 1 << n; mask++) {
    if (ends.start && !(mask & 1)) continue;
    for (let end = 0; end < n; end++) {
      if (!(mask & (1 << end))) continue;
      const prev = mask ^ (1 << end);
      if (ends.end && end === last && prev !== (1 << n) - 1 - (1 << last)) continue;
      const key = mask * n + end;
      if (!prev) {
        if (!ends.start || end === 0) paths.set(key, { cost: 0, order: [end] });
      } else
        for (let j = 0; j < n; j++) {
          const path = paths.get(prev * n + j);
          if (!path) continue;
          const cost = path.cost + leg(stops[j]!, stops[end]!);
          if (cost < (paths.get(key)?.cost ?? Infinity)) paths.set(key, { cost, order: [...path.order, end] });
        }
    }
  }
  const full = (1 << n) - 1;
  const finals = ends.end ? [last] : stops.map((_, i) => i);
  const best = finals
    .map((i) => paths.get(full * n + i))
    .filter((p) => !!p)
    .sort((a, b) => a.cost - b.cost)[0];
  if (!best || best.cost >= estimate(stops).metres - 1) return stops;
  return best.order.map((i) => stops[i]!);
}

/**
 * Takes stop i off the walk and puts the unused landmark that fits best between its neighbours in its place.
 * Places in `skip` (removed earlier) are never brought back. Returns null when nothing is left to swap in.
 */
export function withoutStop(pool: Stop[], route: Stop[], i: number, skip: Set<string>) {
  const spare = pool.filter((p) => !skip.has(p.id) && !route.some((q) => q.id === p.id));
  if (!spare.length) return null;
  const near = [route[i - 1], route[i + 1]].filter((p): p is Stop => !!p);
  const cost = (p: Stop) => near.reduce((sum, q) => sum + leg(p, q), 0) + pool.indexOf(p) * 35;
  const best = [...spare].sort((a, b) => cost(a) - cost(b))[0]!;
  return route.map((p, j) => (j === i ? best : p));
}
const interests = {
  Highlights: null,
  "Views & walks": /park|garden|harbou?r|promenade|view|lake|river|bridge|beach|tower|hill/i,
  "Art & culture": /gallery|museum|art|theat(re|er)|cultur|temple|shrine/i,
  History: /historic|fort|monument|castle|arch|palace|memorial|ancient|heritage/i,
};
export function recommend(pool: Stop[], count: number, plan: Preferences, skip: Set<string> = new Set()) {
  pool = pool.filter((p) => !skip.has(p.id));
  const match = interests[plan.interest];
  const ranked = pool.map((p, i) => ({ p, rank: i - (match?.test(p.name + " " + p.category) ? 9 : 0) })).sort((a, b) => a.rank - b.rank);
  // Limits are per day; legs between days don't count (each day starts fresh).
  const days = Math.min(plan.days ?? 1, count);
  const allowed = days * Math.min(plan.km * 1000, Math.max(0, plan.minutes - Math.ceil(count / days) * 10) * 70);
  const routes = ranked.map(({ p }) => {
    const picked = [p];
    while (picked.length < Math.min(count, pool.length)) {
      const score = (q: (typeof ranked)[number]) => q.rank * 35 + leg(picked.at(-1)!, q.p);
      const next = ranked.filter((q) => !picked.includes(q.p)).sort((a, b) => score(a) - score(b))[0]!;
      picked.push(next.p);
    }
    const quality = ranked.filter((q) => picked.includes(q.p)).reduce((sum, q) => sum + q.rank, 0);
    const m = estimate(picked).metres;
    return { picked, score: Math.max(0, m - allowed) * 10 + quality * 35 + m * 0.1 };
  });
  return shorterWalk(routes.sort((a, b) => a.score - b.score)[0]?.picked ?? []);
}

/** Days in this plan (never more than there are stops). */
export function dayCount(plan: Pick<Preferences, "days"> | null | undefined, stops: number) {
  return Math.max(1, Math.min(plan?.days ?? 1, stops));
}

/**
 * Splits a walk, in order, into `days` parts of about the same walking + shooting time. Each day keeps at least one
 * stop and the stops stay in their order. Returns the index each day starts at (first is always 0).
 */
export function splitDays(stops: Pick<Stop, "position">[], days: number): number[] {
  const n = stops.length;
  days = Math.max(1, Math.min(days, n));
  if (days === 1) return [0];
  const as = stops as Stop[];
  const dayMinutes = (a: number, b: number) => estimate(as.slice(a, b)).minutes;
  let best: { starts: number[]; worst: number; spread: number } | null = null;
  const choose = (starts: number[]) => {
    if (starts.length === days) {
      const ends = [...starts.slice(1), n];
      const mins = starts.map((s, i) => dayMinutes(s, ends[i]!));
      const worst = Math.max(...mins);
      const spread = worst - Math.min(...mins);
      if (!best || worst < best.worst || (worst === best.worst && spread < best.spread)) best = { starts, worst, spread };
      return;
    }
    const from = starts.at(-1)! + 1;
    for (let s = from; s <= n - (days - starts.length); s++) choose([...starts, s]);
  };
  choose([0]);
  return best!.starts;
}

/** Which day (0-based) the stop at index i falls on, given the day starts from splitDays. */
export function dayIndex(starts: number[], i: number) {
  let d = 0;
  while (d + 1 < starts.length && i >= starts[d + 1]!) d++;
  return d;
}

/** A walk still being planned, as saved on the trip. IDs only: names and positions come from the scouted list. */
export const savedWalkSchema = z.object({
  ids: z.array(z.string().min(1).max(1024)).min(1).max(10),
  ends: z.object({ start: z.boolean().optional(), end: z.boolean().optional() }).default({}),
  skip: z.array(z.string().min(1).max(1024)).max(30).default([]),
});
export type SavedWalk = z.infer<typeof savedWalkSchema>;
