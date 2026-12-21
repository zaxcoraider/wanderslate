import { z } from "zod";
import { COVER_DESIGNS, PAGE_DESIGNS, type CoverDesign, type PageContent, type PageDesign } from "./book";

// The owner's own changes to a storybook. Stored apart from the generated pages (diaries.book_edits) and laid
// over them every time the book is served, so "Update storybook" (new photos, new captions) never wipes them.
// Scenes are keyed by their number in the book (1, 2, 3…), which a re-made book keeps.

const text = (max: number) =>
  z
    .string()
    .max(max)
    .transform((s) => s.replace(/\s+\n/g, "\n").trim());

export const sceneEditSchema = z.object({
  caption: text(400).optional(),
  dialogue: text(160).optional(),
  memory: text(400).optional(),
  /** Main photo: 0 = the kept take, n = extra shot n (the kept take then joins the extras). */
  main: z.number().int().min(0).max(4).optional(),
});

export const bookEditsSchema = z.object({
  title: text(80).optional(),
  /** Which scene's photo goes on the cover (its number). Missing = the first scene with a photo. */
  coverScene: z.number().int().min(1).max(20).optional(),
  dedication: text(300).optional(),
  ending: text(300).optional(),
  /** Scene numbers left out of the book. */
  hidden: z.array(z.number().int().min(1).max(20)).max(20).optional(),
  /** Leave out every scene that has no photo. */
  hideEmpty: z.boolean().optional(),
  scenes: z.record(z.string().regex(/^\d{1,2}$/), sceneEditSchema).optional(),
  design: z.enum(PAGE_DESIGNS.map((d) => d.id) as [PageDesign, ...PageDesign[]]).optional(),
  cover: z.enum(COVER_DESIGNS.map((d) => d.id) as [CoverDesign, ...CoverDesign[]]).optional(),
  /** Names for "Starring" in the end credits. Shown only when starringConsent is true. */
  starring: text(120).optional(),
  starringConsent: z.boolean().optional(),
});
export type BookEdits = z.infer<typeof bookEditsSchema>;

export function readEdits(value: unknown): BookEdits {
  const parsed = bookEditsSchema.safeParse(value ?? {});
  return parsed.success ? parsed.data : {};
}

/** Drops empty strings and empty lists, so a cleared box goes back to the generated text. */
export function tidyEdits(e: BookEdits): BookEdits {
  const out: BookEdits = {};
  if (e.title) out.title = e.title;
  if (e.coverScene) out.coverScene = e.coverScene;
  if (e.dedication) out.dedication = e.dedication;
  if (e.ending) out.ending = e.ending;
  if (e.hidden?.length) out.hidden = [...new Set(e.hidden)].sort((a, b) => a - b);
  if (e.hideEmpty) out.hideEmpty = true;
  if (e.design && e.design !== "classic") out.design = e.design;
  if (e.cover && e.cover !== "art") out.cover = e.cover;
  if (e.starring) out.starring = e.starring;
  if (e.starring && e.starringConsent) out.starringConsent = true;
  const scenes = Object.entries(e.scenes ?? {}).flatMap(([n, s]) => {
    const kept = Object.fromEntries(Object.entries(s).filter(([, v]) => (typeof v === "number" ? v > 0 : v)));
    return Object.keys(kept).length ? [[n, kept] as const] : [];
  });
  if (scenes.length) out.scenes = Object.fromEntries(scenes);
  return out;
}

/**
 * The book as the owner wants it: their title and texts over the generated ones, a dedication page after the
 * cover, their ending under the closing line, chosen cover photo, hidden scenes left out (and a chapter page
 * with no scenes left after it dropped). coverPhoto(n) gives scene n's photo for the cover.
 */
export function applyEdits<P>(pages: PageContent<P>[], edits: BookEdits, coverPhoto?: (scene: number) => P | null | undefined): PageContent<P>[] {
  const hidden = new Set(edits.hidden ?? []);
  const show = (p: PageContent<P>) => p.kind !== "scene" || (!hidden.has(p.scene) && !(edits.hideEmpty && !p.photo));
  const kept = pages.filter(show);
  // A chapter page needs at least one scene before the next chapter or the end.
  const withScenes = kept.filter((p, i) => {
    if (p.kind !== "chapter") return true;
    for (const q of kept.slice(i + 1)) {
      if (q.kind === "scene") return true;
      if (q.kind === "chapter" || q.kind === "end") return false;
    }
    return false;
  });
  const scenes = withScenes.filter((p) => p.kind === "scene").length;

  const out: PageContent<P>[] = [];
  for (const p of withScenes) {
    if (p.kind === "cover") {
      const chosen = edits.coverScene ? coverPhoto?.(edits.coverScene) : undefined;
      out.push({ ...p, title: edits.title || p.title, photo: chosen ?? p.photo, ...(edits.cover ? { design: edits.cover } : {}) });
      if (edits.dedication) out.push({ kind: "dedication", text: edits.dedication });
    } else if (p.kind === "scene") {
      const e = edits.scenes?.[String(p.scene)];
      out.push({
        ...p,
        ...swapMain(p.photo, p.extras, e?.main),
        caption: e?.caption || p.caption,
        dialogue: e?.dialogue || p.dialogue,
        ...(e?.memory ? { memory: e.memory } : {}),
        // A speech-bubble page needs words in the bubble.
        layout: p.layout === "bubble" && !(e?.dialogue || p.dialogue) ? "framed" : p.layout,
      });
    } else if (p.kind === "end") {
      out.push({
        ...p,
        scenes,
        ...(edits.ending ? { message: edits.ending } : {}),
        ...(edits.starring && edits.starringConsent ? { starring: edits.starring } : {}),
      });
    } else out.push(p);
  }
  return out;
}

/** The owner's chosen main photo: extra shot n moves into the big frame and the kept take takes its place in the strip. */
export function swapMain<P>(photo: P | null, extras: P[] | undefined, main: number | undefined): { photo: P | null; extras?: P[] } {
  if (!main || !extras || !photo || main > extras.length) return { photo, ...(extras ? { extras } : {}) };
  const strip = [...extras];
  const chosen = strip[main - 1]!;
  strip[main - 1] = photo;
  return { photo: chosen, extras: strip };
}
