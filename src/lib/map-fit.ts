// Web Mercator fit shared by the server (which asks Amazon Location for a static map at this
// exact center and zoom) and the browser (which draws its own numbered pins on top).
// Calibrated against Amazon Location static maps (2026-12-13): 256 logical px per tile at zoom 0,
// the API floors fractional zoom, and the @2x image needs zoom + 1 for the same logical scale.

export const MAP_W = 640;
export const MAP_H = 280;
/** Map sizes (logical px): the storyboard strip, and the taller map page in the storybook. */
export const MAP_SIZES = { strip: [MAP_W, MAP_H], page: [560, 460] } as const;
export type MapShape = keyof typeof MAP_SIZES;
const PAD = 44;
const TILE = 256;

type LngLat = [number, number];

function project([lng, lat]: LngLat): [number, number] {
  const s = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  return [(lng + 180) / 360, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)];
}

function unproject([x, y]: [number, number]): LngLat {
  const lng = x * 360 - 180;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;
  return [lng, lat];
}

/** Zoom to send with a map@2x request for the same logical scale as `zoom`. */
export const zoomFor2x = (zoom: number) => zoom + 1;

export type MapFit = { center: LngLat; zoom: number; pins: { left: number; top: number }[] };

/** Center + zoom that fit all points, and each point's position as a percentage of the image. */
export function fitMap(points: LngLat[], w = MAP_W, h = MAP_H): MapFit {
  const xy = points.map(project);
  const xs = xy.map((p) => p[0]);
  const ys = xy.map((p) => p[1]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const spanX = Math.max(maxX - minX, 1e-9);
  const spanY = Math.max(maxY - minY, 1e-9);
  const raw = Math.log2(Math.min((w - 2 * PAD) / (spanX * TILE), (h - 2 * PAD) / (spanY * TILE)));
  const zoom = Math.floor(Math.max(3, Math.min(16, raw)));
  const scale = TILE * 2 ** zoom;
  return {
    center: unproject([cx, cy]),
    zoom,
    pins: xy.map(([x, y]) => ({ left: ((w / 2 + (x - cx) * scale) / w) * 100, top: ((h / 2 + (y - cy) * scale) / h) * 100 })),
  };
}

/**
 * Pushes pins that sit on top of each other apart (positions in % of a w×h box), so every number can be
 * read and tapped. `gap` is the smallest distance between pin centres, in the box's own units.
 */
export function spreadPins(pins: { left: number; top: number }[], w: number, h: number, gap: number) {
  const p = pins.map((q) => ({ x: (q.left / 100) * w, y: (q.top / 100) * h }));
  const pad = gap / 2;
  for (let round = 0; round < 60; round++) {
    let moved = false;
    for (let i = 0; i < p.length; i++)
      for (let j = i + 1; j < p.length; j++) {
        const a = p[i]!;
        const b = p[j]!;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        if (d >= gap) continue;
        if (d < 0.01) [dx, dy, d] = [Math.cos(j), Math.sin(j), 1]; // same spot: pick a direction
        const push = (gap - d) / 2 + 0.01;
        a.x -= (dx / d) * push;
        a.y -= (dy / d) * push;
        b.x += (dx / d) * push;
        b.y += (dy / d) * push;
        moved = true;
      }
    for (const q of p) {
      q.x = Math.min(w - pad, Math.max(pad, q.x));
      q.y = Math.min(h - pad, Math.max(pad, q.y));
    }
    if (!moved) break;
  }
  return p.map((q) => ({ left: (q.x / w) * 100, top: (q.y / h) * 100 }));
}

/** Fewer points along a line (Douglas–Peucker in degrees), keeping its shape: at most `max` points. */
export function simplifyLine(points: LngLat[], max = 120): LngLat[] {
  if (points.length <= max) return points;
  let tol = 1e-5;
  let out = points;
  while (out.length > max && tol < 1) {
    out = dp(points, tol);
    tol *= 2;
  }
  return out;
}

function dp(pts: LngLat[], tol: number): LngLat[] {
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = pts[a]!;
    const [bx, by] = pts[b]!;
    const len = Math.hypot(bx - ax, by - ay) || 1e-12;
    let far = -1;
    let best = tol;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = pts[i]!;
      const d = Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / len;
      if (d > best) [best, far] = [d, i];
    }
    if (far >= 0) {
      keep[far] = 1;
      stack.push([a, far], [far, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

/** Where any point lands (in % of the w×h box) on a map fitted by fitMap. */
export function placeOnMap(fit: MapFit, point: LngLat, w: number, h: number): { left: number; top: number } {
  const [cx, cy] = project(fit.center);
  const [x, y] = project(point);
  const scale = TILE * 2 ** fit.zoom;
  return { left: ((w / 2 + (x - cx) * scale) / w) * 100, top: ((h / 2 + (y - cy) * scale) / h) * 100 };
}

/**
 * Drops places whose map point is a stand-in: when 3 or more differently named places sit within `metres` of one
 * spot (Manali's Hidimba Temple, Naggar Castle and Beas River all at the town centre), the map data doesn't know
 * where they are. Real landmarks don't stack like that. Pairs are kept (a temple and its gate can be that close).
 */
export function dropStacked<P extends { name: string; position: [number, number] }>(places: P[], metres = 25): P[] {
  const near = (a: P, b: P) => {
    const dy = (a.position[1] - b.position[1]) * 111_320;
    const dx = (a.position[0] - b.position[0]) * 111_320 * Math.cos((a.position[1] * Math.PI) / 180);
    return Math.hypot(dx, dy) <= metres;
  };
  return places.filter((p) => places.filter((q) => q.name !== p.name && near(p, q)).length < 2);
}
