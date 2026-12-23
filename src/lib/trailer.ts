import type { Book, PhotoView } from "./book";
import type { StoryStyle } from "./schemas";

// The trailer: a short film made in the browser from the storybook (real photos, script, route, credits).
// This file only plans it: which shots, how long, how they cut. The player draws and records it.

export const TRAILER_LENGTHS = [15, 30, 60] as const;
export type TrailerLength = (typeof TRAILER_LENGTHS)[number];
export const TRAILER_SHAPES = {
  vertical: { w: 720, h: 1280, name: "Vertical (phones, Reels)" },
  horizontal: { w: 1280, h: 720, name: "Horizontal (YouTube, TV)" },
} as const;
export type TrailerShape = keyof typeof TRAILER_SHAPES;

export type Cut = "fade" | "slide" | "flash" | "zoom" | "glitch";

/** How each genre edits: shortest scene, how it cuts, how long a cut takes, music tempo. */
export const GENRE_EDIT: Record<StoryStyle, { minScene: number; cut: Cut; cutTime: number; bpm: number; tagline: string }> = {
  adventure: { minScene: 2.2, cut: "slide", cutTime: 0.45, bpm: 112, tagline: "One city. One map. No turning back." },
  heist: { minScene: 1.6, cut: "flash", cutTime: 0.2, bpm: 124, tagline: "Every street has a secret. They came for all of them." },
  romance: { minScene: 3, cut: "fade", cutTime: 0.9, bpm: 76, tagline: "Some cities are made for two." },
  mystery: { minScene: 2.8, cut: "fade", cutTime: 0.7, bpm: 84, tagline: "Nothing here is what it seems." },
  comedy: { minScene: 1.9, cut: "zoom", cutTime: 0.3, bpm: 132, tagline: "What could possibly go wrong?" },
  scifi: { minScene: 2.2, cut: "glitch", cutTime: 0.35, bpm: 118, tagline: "The future was hiding in plain sight." },
};

export type ShotBody =
  | { kind: "title"; title: string; place: string; kicker: string; tagline: string }
  | { kind: "cast"; lines: string[] }
  | { kind: "route"; points: [number, number][]; names: string[] }
  | { kind: "scene"; scene: number; landmark: string; title: string; photo: PhotoView | string | null; subtitle: string | null }
  | { kind: "credits"; title: string; starring: string; locations: string[]; place: string; /** The demo: nobody was really there. */ sample?: boolean };
export type Shot = { start: number; dur: number } & ShotBody;

const KICKER: Record<StoryStyle, string> = {
  adventure: "An adventure",
  heist: "A heist film",
  romance: "A love story",
  mystery: "A mystery",
  comedy: "A comedy",
  scifi: "A science-fiction film",
};

const round = (n: number) => Math.round(n * 100) / 100;

/** Picks n items spread evenly through a list (always the first and the last). */
export function spread<T>(items: T[], n: number): T[] {
  if (items.length <= n) return items;
  if (n <= 1) return items.slice(0, Math.max(0, n));
  return Array.from({ length: n }, (_, i) => items[Math.round((i * (items.length - 1)) / (n - 1))]!);
}

/** "the Detective and the Lookout" → the trailer's cast card. Names only when the owner agreed (end credits). */
export function castLines(book: Pick<Book, "cast" | "pages">): string[] {
  const end = book.pages.find((p) => p.kind === "end");
  const starring = end?.kind === "end" ? end.starring : undefined;
  if (starring) return [starring];
  const roles = [...new Set(book.cast ?? [])];
  return roles.length ? roles.map((r) => "The " + r) : ["You"];
}

export function planTrailer(book: Book, seconds: TrailerLength): Shot[] {
  const edit = GENRE_EDIT[book.style];
  const scenes = book.pages.flatMap((p) => {
    if (p.kind !== "scene") return [];
    const photo = p.photo ?? (book.sample ? (p.sticker ?? null) : null);
    return photo ? [{ ...p, photo }] : [];
  });
  const map = book.pages.find((p) => p.kind === "map");
  const route = map?.kind === "map" && map.points.length >= 2 ? map : null;
  const cover = book.pages.find((p) => p.kind === "cover");

  // Fixed parts scale with the length; scenes get the rest.
  const title = seconds === 15 ? 2.6 : seconds === 30 ? 3.6 : 5;
  const cast = seconds === 15 ? 0 : seconds === 30 ? 2.4 : 3.6;
  const routeTime = route ? (seconds === 15 ? 0 : seconds === 30 ? 3 : 5) : 0;
  const credits = seconds === 15 ? 2.6 : seconds === 30 ? 4 : 7;
  const left = seconds - title - cast - routeTime - credits;
  const count = Math.max(scenes.length ? 1 : 0, Math.min(scenes.length, Math.floor(left / edit.minScene)));
  const picked = spread(scenes, count);
  // With no photos at all, title and credits share the whole film.
  const sceneTime = picked.length ? left / picked.length : 0;
  const extra = picked.length ? 0 : left / 2;

  const shots: Shot[] = [];
  let t = 0;
  const add = (dur: number, s: ShotBody) => {
    if (dur <= 0) return;
    shots.push({ ...s, start: round(t), dur: round(dur) });
    t += dur;
  };
  add(title + extra, {
    kind: "title",
    title: book.title,
    place: book.place,
    kicker: KICKER[book.style],
    tagline: cover?.kind === "cover" && cover.quote ? cover.quote : edit.tagline,
  });
  add(cast, { kind: "cast", lines: castLines(book) });
  if (route) add(routeTime, { kind: "route", points: route.points, names: route.names });
  for (const s of picked)
    add(sceneTime, { kind: "scene", scene: s.scene, landmark: s.landmark, title: s.title, photo: s.photo, subtitle: s.dialogue || null });
  const starring = castLines(book);
  add(credits + extra, {
    kind: "credits",
    title: book.title,
    starring: starring.join(" · "),
    locations: route ? route.names : scenes.map((s) => s.landmark),
    place: book.place,
    ...(book.sample ? { sample: true } : {}),
  });
  // Rounding: the last shot ends exactly at the chosen length.
  const last = shots.at(-1)!;
  last.dur = round(seconds - last.start);
  return shots;
}

/** The shot playing at time t, and how far into it (0–1). */
export function shotAt(shots: Shot[], t: number): { shot: Shot; index: number; p: number } {
  let index = shots.findIndex((s) => t < s.start + s.dur);
  if (index < 0) index = shots.length - 1;
  const shot = shots[index]!;
  return { shot, index, p: Math.min(1, Math.max(0, (t - shot.start) / shot.dur)) };
}

/** The best video type this browser can record (MP4 where possible, as phones and WhatsApp prefer it). */
export function pickVideoType(supported: (type: string) => boolean): { mime: string; ext: "mp4" | "webm" } | null {
  for (const mime of ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"])
    if (supported(mime)) return { mime, ext: mime.startsWith("video/mp4") ? "mp4" : "webm" };
  return null;
}

/** The trailer narrator per genre (Amazon Polly neural voices available in ap-south-1). */
export const NARRATOR: Record<StoryStyle, { voice: string; lang: "en-US" | "en-GB" }> = {
  adventure: { voice: "Matthew", lang: "en-US" },
  heist: { voice: "Gregory", lang: "en-US" },
  romance: { voice: "Joanna", lang: "en-US" },
  mystery: { voice: "Brian", lang: "en-GB" },
  comedy: { voice: "Joey", lang: "en-US" },
  scifi: { voice: "Stephen", lang: "en-US" },
};

const WORDS_PER_SECOND = 2.3;

/** The longest whole sentence or clause of `text` that can be said in `seconds`, or null if none fits. */
export function sayable(text: string, seconds: number): string | null {
  const budget = Math.floor(seconds * WORDS_PER_SECOND);
  const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
  const sentences = text.replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s/);
  const first = sentences[0] ?? "";
  if (first && words(first) <= budget) {
    // As many whole sentences as fit.
    let said = first;
    for (const next of sentences.slice(1)) {
      if (words(said + " " + next) > budget) break;
      said += " " + next;
    }
    return said;
  }
  const clause = first.split(/,\s|;\s|\s[–—]\s/)[0]?.replace(/[,;]$/, "") ?? "";
  return clause && words(clause) >= 3 && words(clause) <= budget ? clause.replace(/[.!?]?$/, ".") : null;
}

/** What the narrator says and when: the tagline over the title, a line per scene, the title over the credits. */
export function narrationLines(shots: Shot[], captions: Record<number, string>): { start: number; text: string }[] {
  const out: { start: number; text: string }[] = [];
  for (const s of shots) {
    const room = s.dur - 0.6;
    const text =
      s.kind === "title" ? sayable(s.tagline, room) : s.kind === "scene" ? sayable(captions[s.scene] ?? "", room) : s.kind === "credits" ? sayable(s.title + ".", room) : null;
    if (text) out.push({ start: Math.round((s.start + 0.3) * 100) / 100, text });
  }
  return out;
}
