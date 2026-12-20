import type { StoryStyle } from "./schemas";

// The assembled storybook, as the viewer, the share page, the PDF and the demo all read it.
// Stored as one row per page in `pages` (content_json); photo keys become short-lived URLs when served.

export type PhotoRef = { key: string; small: boolean; width: number; height: number };
export type PhotoView = { url: string; width: number; height: number };

export type SceneLayout = "full" | "framed" | "bubble";

export type PageContent<P> =
  | { kind: "cover"; title: string; quote: string; place: string; photo: P | null }
  | { kind: "map"; points: [number, number][]; names: string[] }
  | { kind: "chapter"; act: number; heading: string }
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
  | { kind: "end"; line: string; place: string; scenes: number; /** The owner's ending message. */ message?: string };

export type StoredPage = PageContent<PhotoRef>;

/** How the inside pages look. The cover always keeps the style's own art. */
export const PAGE_DESIGNS = [
  { id: "classic", name: "Classic", hint: "Painted frames, photos with a thin line" },
  { id: "photo", name: "Big photos", hint: "Your photo fills the page, words on top" },
  { id: "polaroid", name: "Polaroid", hint: "Tilted instant photos, handwritten line" },
  { id: "scrapbook", name: "Scrapbook", hint: "Kraft paper, tape, ticket stubs and stamps" },
  { id: "cinematic", name: "Cinematic", hint: "Dark pages, widescreen photos, subtitles" },
  { id: "comic", name: "Comic", hint: "Bold panels, speech bubbles, caption boxes" },
] as const;
export type PageDesign = (typeof PAGE_DESIGNS)[number]["id"];
export type EditableScene = { scene: number; landmark: string; caption: string; dialogue: string | null; photo: PhotoView | null };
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
  /** Owner only: every scene as generated (before their edits), for the book editor. */
  editable?: EditableScene[];
};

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
