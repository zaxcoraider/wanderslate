import type { StoryStyle } from "./schemas";

// The assembled storybook, as the viewer, the share page, the PDF and the demo all read it.
// Stored as one row per page in `pages` (content_json); photo keys become short-lived URLs when served.

export type PhotoRef = { key: string; small: boolean; width: number; height: number };
export type PhotoView = { url: string; width: number; height: number };

export type SceneLayout = "full" | "framed" | "bubble";

export type PageContent<P> =
  | { kind: "cover"; title: string; quote: string; place: string; photo: P | null; /** The owner's cover design (missing = painted art). */ design?: CoverDesign }
  | { kind: "map"; points: [number, number][]; names: string[]; /** Each stop's landmark painting (filled in when served). */ stickers?: (string | null)[] }
  | { kind: "chapter"; act: number; heading: string; /** Paintings of this act's stops (filled in when served). */ art?: string[]; /** This act's stops, and one of their photos (filled in when served). */ stops?: { name: string; art: string | null }[]; photo?: P | null }
  /** The owner's dedication, right after the cover (only when they wrote one). */
  | { kind: "dedication"; text: string }
  | {
      kind: "scene";
      layout: SceneLayout;
      scene: number;
      landmark: string;
      title: string;
      caption: string;
      dialogue: string | null;
      photo: P | null;
      /** Extra shots for this scene (a small strip under the photo). Missing on books made before Dec 19. */
      extras?: P[];
      /** Filled in when served: the landmark's AI sticker and its location for map links. */
      sticker?: string | null;
      geo?: [number, number] | null;
      /** The owner's own memory of this stop, as a handwritten note. */
      memory?: string;
    }
  | { kind: "end"; line: string; place: string; scenes: number; /** The owner's ending message. */ message?: string; /** Names in the credits, only with the owner's explicit consent. */ starring?: string };

export type StoredPage = PageContent<PhotoRef>;

/** Cover looks: the style's painted frame, your photo full-bleed under the title, or quiet type with a small photo. */
export const COVER_DESIGNS = [
  { id: "art", name: "Painted", hint: "The style's painted frame" },
  { id: "photo", name: "Your photo", hint: "Your photo fills the cover" },
  { id: "minimal", name: "Minimal", hint: "Big type, small photo" },
] as const;
export type CoverDesign = (typeof COVER_DESIGNS)[number]["id"];

/** How the inside pages look. The cover always keeps the style's own art. */
export const PAGE_DESIGNS = [
  { id: "classic", name: "Classic", hint: "Painted frames, photos with a thin line" },
  { id: "photo", name: "Big photos", hint: "Your photo fills the page, words on top" },
  { id: "polaroid", name: "Polaroid", hint: "Tilted instant photos, handwritten line" },
  { id: "scrapbook", name: "Scrapbook", hint: "Kraft paper, tape, ticket stubs and stamps" },
  { id: "cinematic", name: "Cinematic", hint: "A strip of film, clapperboard and subtitles" },
  { id: "comic", name: "Comic", hint: "Bold panels, speech bubbles, caption boxes" },
] as const;
export type PageDesign = (typeof PAGE_DESIGNS)[number]["id"];
export type EditableScene = { scene: number; landmark: string; caption: string; dialogue: string | null; photo: PhotoView | null; /** Extra shots, in the order they were added (main photo choice swaps one in). */ extras?: PhotoView[] };
export type BookPage = PageContent<PhotoView>;

export type Book = {
  title: string;
  style: StoryStyle;
  place: string;
  pages: BookPage[];
  /** Where the route map image comes from (owner, share link or demo), or null for no map image. */
  mapSrc: string | null;
  /** AI frame art for this city and style; null until it is made (the pages then draw a simple border). */
  art: { cover: string | null; page: string | null };
  /** The demo: scenes without photos show their landmark painting where your photo would go. */
  sample?: boolean;
  /** The owner's chosen page design (missing = classic). */
  design?: PageDesign;
  /** The cast's roles from Start a trip ("Detective", "Lookout"), never their names. */
  cast?: string[];
  /** Owner only: every scene as generated (before their edits), for the book editor. */
  editable?: EditableScene[];
};

/** True when two lines say the same thing, give or take capitals, quotes and punctuation (so a page never prints one twice). */
export function sameLine(a: string | null | undefined, b: string | null | undefined): boolean {
  const bare = (s: string | null | undefined) => (s ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  return bare(a) !== "" && bare(a) === bare(b);
}

/** Acts for chapter pages: a three-act film over N scenes. */
export function actStarts(count: number): number[] {
  if (count < 4) return [0];
  return [0, Math.round(count / 3), Math.round((2 * count) / 3)];
}

export const ACT_HEADINGS: Record<StoryStyle, string[]> = {
  heist: ["The setup", "The job", "The getaway"],
  romance: ["Arrival", "Falling", "Goodnight"],
  mystery: ["The tip-off", "The trail", "The reveal"],
  adventure: ["The map", "The quest", "The treasure"],
  comedy: ["The big plan", "Everything goes wrong", "The happy ending"],
  scifi: ["Arrival", "The glitch", "Return"],
};

/** How wide each style's cover lettering runs: average capital width in em (measured in the browser, Dec 21). */
const PLACE_LETTER_EM: Record<StoryStyle, number> = { adventure: 0.77, heist: 0.64, romance: 0.68, mystery: 0.45, comedy: 0.65, scifi: 0.82 };

/**
 * Cover place name size (CSS): big for short names, and never wider than the cover's text panel (~62cqw),
 * so a long word like ISTANBUL in a wide font shrinks instead of breaking in the middle.
 */
export function coverPlaceSize(name: string, style: StoryStyle): string {
  const byCount = name.length <= 6 ? 17 : name.length <= 10 ? 13 : name.length <= 16 ? 9.5 : 7.5;
  const longest = Math.max(1, ...name.split(/\s+/).map((w) => w.length));
  const fit = 58 / (longest * PLACE_LETTER_EM[style] * 1.1);
  return `calc(${Math.min(byCount, Math.floor(fit * 10) / 10)} * var(--u))`;
}

/** Title size (cqw): the wanted size, or smaller so the longest word still fits on one line of the page. */
export function titleSize(text: string, style: StoryStyle, max: number): string {
  const longest = Math.max(1, ...text.split(/\s+/).map((w) => w.length));
  return `calc(${Math.min(max, Math.floor((740 / (longest * (PLACE_LETTER_EM[style] + 0.1)))) / 10)} * var(--u))`;
}

/**
 * Illustrated chapter and route pages from the landmark paintings the scenes already have (no extra AI):
 * a chapter shows up to three paintings of its own stops, their names and one photo (the last act shows its first, so the ending stays a surprise); the route page puts each stop's painting by its name.
 */
export function illustrate<P>(pages: PageContent<P>[]): PageContent<P>[] {
  const stickerOf = (p: PageContent<P>) => (p.kind === "scene" ? (p.sticker ?? null) : null);
  const scenes = pages.filter((p) => p.kind === "scene");
  const lastAct = pages.map((p) => p.kind).lastIndexOf("chapter");
  return pages.map((p, i) => {
    if (p.kind === "map") return { ...p, stickers: p.names.map((_, n) => (scenes[n] ? stickerOf(scenes[n]!) : null)) };
    if (p.kind !== "chapter") return p;
    const art: string[] = [];
    const stops: { name: string; art: string | null }[] = [];
    let photo: P | null = null;
    for (const q of pages.slice(i + 1)) {
      if (q.kind === "chapter" || q.kind === "end") break;
      const s = stickerOf(q);
      if (s && art.length < 3) art.push(s);
      if (q.kind !== "scene") continue;
      stops.push({ name: q.landmark, art: s });
      photo = i === lastAct ? (photo ?? q.photo) : (q.photo ?? photo);
    }
    return { ...p, ...(art.length ? { art } : {}), stops, photo };
  });
}
