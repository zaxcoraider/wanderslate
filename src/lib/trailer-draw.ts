import { fitMap, MAP_SIZES } from "./map-fit";
import { GENRE_EDIT, shotAt, type Shot } from "./trailer";
import type { StoryStyle } from "./schemas";

// Draws one frame of the trailer on a canvas at time t. Browser only. Photos are shown as taken: the camera
// moves over them (slow zoom and pan), nothing in a photo is changed.

export type Fonts = { title: string; label: string; body: string };
export type Assets = { photos: Map<string, ImageBitmap>; cover: ImageBitmap | null; map: ImageBitmap | null };
export type Stage = { ctx: CanvasRenderingContext2D; w: number; h: number; style: StoryStyle; shots: Shot[]; assets: Assets; fonts: Fonts };

const GOLD = "#f5b700";
const ease = (x: number) => 1 - (1 - x) ** 3;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** 0 → 1 between a and b of the shot's progress. */
const between = (p: number, a: number, b: number) => ease(clamp01((p - a) / (b - a)));

export function photoKey(photo: { url: string } | string) {
  return typeof photo === "string" ? photo : photo.url;
}

export function drawFrame(s: Stage, t: number) {
  const { ctx, w, h, shots, style } = s;
  const { shot, index, p } = shotAt(shots, t);
  const { cut, cutTime } = GENRE_EDIT[style];
  const local = t - shot.start;
  ctx.save();
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, w, h);
  if (index > 0 && local < cutTime) {
    const q = ease(local / cutTime);
    const prev = shots[index - 1]!;
    if (cut === "fade") {
      drawShot(s, prev, 1);
      ctx.globalAlpha = q;
      drawShot(s, shot, p);
    } else if (cut === "slide") {
      ctx.save();
      ctx.translate(-q * w, 0);
      drawShot(s, prev, 1);
      ctx.restore();
      ctx.translate((1 - q) * w, 0);
      drawShot(s, shot, p);
    } else if (cut === "zoom") {
      const k = 1 + (1 - q) * 0.3;
      ctx.translate(w / 2, h / 2);
      ctx.scale(k, k);
      ctx.translate(-w / 2, -h / 2);
      drawShot(s, shot, p);
    } else {
      drawShot(s, shot, p);
      if (cut === "flash") {
        ctx.fillStyle = `rgb(255 255 255 / ${(1 - q) * 0.85})`;
        ctx.fillRect(0, 0, w, h);
      } else glitch(ctx, w, h, 1 - q, Math.floor(t * 30));
    }
  } else drawShot(s, shot, p);
  ctx.restore();
  // Film grain-free letterbox lines keep it cinematic in both shapes.
  ctx.fillStyle = "#000";
  const bar = Math.round(h * 0.035);
  ctx.fillRect(0, 0, w, bar);
  ctx.fillRect(0, h - bar, w, bar);
}

function glitch(ctx: CanvasRenderingContext2D, w: number, h: number, k: number, seed: number) {
  let r = seed * 9301 + 49297;
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 7; i++) {
    const y = rnd() * h;
    const bh = 6 + rnd() * h * 0.06;
    const dx = (rnd() - 0.5) * w * 0.12 * k;
    ctx.drawImage(ctx.canvas, 0, y, w, bh, dx, y, w, bh);
    ctx.fillStyle = i % 2 ? `rgb(0 255 255 / ${0.18 * k})` : `rgb(255 0 200 / ${0.18 * k})`;
    ctx.fillRect(0, y, w, bh);
  }
}

function cover(ctx: CanvasRenderingContext2D, img: ImageBitmap, w: number, h: number, zoom = 1, panX = 0, panY = 0) {
  const k = Math.max(w / img.width, h / img.height) * zoom;
  const dw = img.width * k;
  const dh = img.height * k;
  ctx.drawImage(img, (w - dw) / 2 + panX * (dw - w) / 2, (h - dh) / 2 + panY * (dh - h) / 2, dw, dh);
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? line + " " + word : word;
    if (ctx.measureText(next).width > max && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** Text that shrinks until it fits in `lines` lines of width max. Returns the height used. */
function fitText(ctx: CanvasRenderingContext2D, text: string, font: (px: number) => string, px: number, max: number, x: number, y: number, maxLines = 2, lineGap = 1.05) {
  let size = px;
  let lines: string[];
  for (;;) {
    ctx.font = font(size);
    lines = wrap(ctx, text, max);
    if ((lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= max)) || size < 14) break;
    size *= 0.9;
  }
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * size * lineGap));
  return lines.length * size * lineGap;
}

function spaced(ctx: CanvasRenderingContext2D, text: string, x: number, y: number) {
  ctx.letterSpacing = "0.2em";
  ctx.fillText(text, x, y);
  ctx.letterSpacing = "0px";
}

function drawShot(s: Stage, shot: Shot, p: number) {
  const { ctx, w, h, fonts, assets } = s;
  const unit = Math.min(w, h) / 100;
  const cx = w / 2;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  switch (shot.kind) {
    case "title": {
      if (assets.cover) {
        ctx.globalAlpha *= 0.45;
        cover(ctx, assets.cover, w, h, 1.05 + p * 0.08);
        ctx.globalAlpha /= 0.45;
      }
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "rgb(0 0 0 / .55)");
      g.addColorStop(0.5, "rgb(0 0 0 / .35)");
      g.addColorStop(1, "rgb(0 0 0 / .8)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      const a = ctx.globalAlpha;
      ctx.globalAlpha = a * between(p, 0, 0.25);
      ctx.fillStyle = GOLD;
      ctx.font = `700 ${unit * 3.6}px ${fonts.label}`;
      spaced(ctx, shot.kicker.toUpperCase(), cx, h * 0.38);
      ctx.globalAlpha = a * between(p, 0.15, 0.45);
      ctx.fillStyle = "#fff";
      const used = fitText(ctx, shot.title, (px) => `700 ${px}px ${fonts.title}`, unit * 12, w * 0.86, cx, h * 0.38 + unit * 14, 3);
      ctx.globalAlpha = a * between(p, 0.35, 0.6);
      ctx.font = `700 ${unit * 4.2}px ${fonts.label}`;
      ctx.fillStyle = GOLD;
      spaced(ctx, shot.place.toUpperCase(), cx, h * 0.38 + unit * 14 + used + unit * 4);
      ctx.globalAlpha = a * between(p, 0.55, 0.85);
      ctx.fillStyle = "rgb(255 255 255 / .85)";
      fitText(ctx, shot.tagline, (px) => `italic ${px}px ${fonts.body}`, unit * 4.4, w * 0.8, cx, h * 0.84, 2, 1.25);
      ctx.globalAlpha = a;
      break;
    }
    case "cast": {
      ctx.fillStyle = "#0b0f16";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = GOLD;
      ctx.font = `700 ${unit * 3.6}px ${fonts.label}`;
      const lines = shot.lines;
      const step = unit * 13;
      const top = h / 2 - ((lines.length - 1) * step) / 2;
      spaced(ctx, "STARRING", cx, top - unit * 12);
      const a = ctx.globalAlpha;
      lines.forEach((l, i) => {
        const start = 0.1 + (i * 0.6) / lines.length;
        ctx.globalAlpha = a * between(p, start, start + 0.2);
        ctx.fillStyle = "#fff";
        fitText(ctx, l.toUpperCase(), (px) => `700 ${px}px ${fonts.title}`, unit * 9, w * 0.86, cx, top + i * step + unit * 3, 1);
      });
      ctx.globalAlpha = a;
      break;
    }
    case "route": {
      ctx.fillStyle = "#0b0f16";
      ctx.fillRect(0, 0, w, h);
      const [mw, mh] = MAP_SIZES.page;
      const k = Math.min((w * 0.92) / mw, (h * 0.7) / mh);
      const rw = mw * k;
      const rh = mh * k;
      const rx = (w - rw) / 2;
      const ry = (h - rh) / 2 + unit * 3;
      if (assets.map) {
        ctx.globalAlpha *= 0.85;
        ctx.drawImage(assets.map, rx, ry, rw, rh);
        ctx.globalAlpha /= 0.85;
      }
      const pins = fitMap(shot.points, mw, mh).pins.map((pin) => [rx + (pin.left / 100) * rw, ry + (pin.top / 100) * rh] as const);
      // The line draws itself stop by stop, then the last name holds.
      const prog = between(p, 0.08, 0.85) * (pins.length - 1);
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = unit * 1.1;
      ctx.lineCap = ctx.lineJoin = "round";
      ctx.beginPath();
      pins.forEach(([x, y], i) => {
        if (i > Math.ceil(prog)) return;
        if (i === 0) ctx.moveTo(x, y);
        else {
          const f = Math.min(1, prog - (i - 1));
          const [px, py] = pins[i - 1]!;
          ctx.lineTo(px + (x - px) * f, py + (y - py) * f);
        }
      });
      ctx.stroke();
      pins.forEach(([x, y], i) => {
        if (i > prog + 0.001) return;
        ctx.fillStyle = "#1b2230";
        ctx.beginPath();
        ctx.arc(x, y, unit * 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = GOLD;
        ctx.lineWidth = unit * 0.6;
        ctx.stroke();
        ctx.fillStyle = "#fff";
        ctx.font = `700 ${unit * 3.2}px ${fonts.label}`;
        ctx.textBaseline = "middle";
        ctx.fillText(String(i + 1), x, y + unit * 0.2);
        ctx.textBaseline = "alphabetic";
      });
      ctx.fillStyle = GOLD;
      ctx.font = `700 ${unit * 3.6}px ${fonts.label}`;
      spaced(ctx, "THE ROUTE", cx, ry - unit * 5);
      const at = Math.min(shot.names.length - 1, Math.round(prog));
      ctx.fillStyle = "#fff";
      fitText(ctx, `${at + 1}. ${shot.names[at] ?? ""}`, (px) => `700 ${px}px ${fonts.title}`, unit * 6, w * 0.86, cx, ry + rh + unit * 10, 1);
      break;
    }
    case "scene": {
      const img = shot.photo ? assets.photos.get(photoKey(shot.photo)) : undefined;
      const odd = shot.scene % 2 === 1;
      // Demo paintings have torn transparent edges: start closer so the edges stay out of frame.
      const base = typeof shot.photo === "string" ? 1.22 : 1.04;
      if (img && typeof shot.photo === "string") {
        ctx.save();
        ctx.filter = "blur(24px) brightness(0.7)";
        cover(ctx, img, w, h, 1.6);
        ctx.restore();
      }
      if (img) cover(ctx, img, w, h, base + p * 0.12, (odd ? -0.5 : 0.5) * (1 - p) + (odd ? 0.5 : -0.5) * p, -0.2 + p * 0.3);
      const g = ctx.createLinearGradient(0, h * 0.45, 0, h);
      g.addColorStop(0, "rgb(0 0 0 / 0)");
      g.addColorStop(1, "rgb(0 0 0 / .85)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      const a = ctx.globalAlpha;
      ctx.textAlign = "left";
      const x = unit * 7;
      ctx.globalAlpha = a * between(p, 0.05, 0.3);
      ctx.fillStyle = GOLD;
      ctx.font = `700 ${unit * 3}px ${fonts.label}`;
      ctx.letterSpacing = "0.18em";
      const kick = `SCENE ${shot.scene} · ${shot.landmark.toUpperCase()}`;
      ctx.fillText(wrap(ctx, kick, w - 2 * x)[0] ?? kick, x, h * 0.1);
      ctx.letterSpacing = "0px";
      ctx.fillStyle = "#fff";
      ctx.globalAlpha = a * between(p, 0.1, 0.35);
      const titleY = shot.subtitle ? h * 0.72 : h * 0.84;
      fitText(ctx, shot.title, (px) => `700 ${px}px ${fonts.title}`, unit * 8, w - 2 * x, x, titleY, 2);
      if (shot.subtitle) {
        // Subtitles: the scene's line, on a dark band so it reads on any photo.
        ctx.globalAlpha = a * between(p, 0.3, 0.5);
        ctx.textAlign = "center";
        ctx.font = `${unit * 4.4}px ${fonts.body}`;
        const lines = wrap(ctx, `“${shot.subtitle}”`, w * 0.82).slice(0, 3);
        const lh = unit * 5.6;
        const top = h * 0.88 - (lines.length - 1) * lh;
        lines.forEach((l, i) => {
          const tw = ctx.measureText(l).width;
          ctx.fillStyle = "rgb(0 0 0 / .6)";
          ctx.fillRect(cx - tw / 2 - unit * 1.5, top + i * lh - unit * 4.4, tw + unit * 3, lh);
          ctx.fillStyle = "#fff6c8";
          ctx.fillText(l, cx, top + i * lh);
        });
      }
      ctx.globalAlpha = a;
      ctx.textAlign = "center";
      break;
    }
    case "credits": {
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, w, h);
      const rows: [string, "kick" | "name" | "title" | "gap"][] = [
        [shot.title, "title"],
        ["", "gap"],
        ["STARRING", "kick"],
        [shot.starring, "name"],
        ["", "gap"],
        ["LOCATIONS", "kick"],
        ...shot.locations.slice(0, 8).map((l) => [l, "name"] as [string, "name"]),
        ["", "gap"],
        [shot.sample ? "SET IN" : "SHOT ON LOCATION IN", "kick"],
        [shot.place, "name"],
        ["", "gap"],
        ["DIRECTED BY", "kick"],
        ["Wanderslate, your AI film director", "name"],
      ];
      const size = { kick: unit * 3, name: unit * 4.6, title: unit * 9, gap: unit * 3 };
      const total = rows.reduce((n, [, k]) => n + size[k] * 1.5, 0);
      const offset = Math.max(0, total - h * 0.8) * between(p, 0.15, 0.95);
      let y = Math.max(h * 0.1, (h - total) / 2) + unit * 6 - offset;
      const a = ctx.globalAlpha;
      ctx.globalAlpha = a * between(p, 0, 0.15);
      for (const [text, k] of rows) {
        if (k !== "gap") {
          ctx.fillStyle = k === "kick" ? GOLD : "#fff";
          if (k === "kick") {
            ctx.font = `700 ${size.kick}px ${fonts.label}`;
            spaced(ctx, text, cx, y);
          } else fitText(ctx, text, (px) => (k === "title" ? `700 ${px}px ${fonts.title}` : `${px}px ${fonts.body}`), size[k], w * 0.86, cx, y, 1);
        }
        y += size[k] * 1.5;
      }
      ctx.globalAlpha = a;
      break;
    }
  }
}
