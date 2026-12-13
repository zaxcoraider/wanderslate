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
