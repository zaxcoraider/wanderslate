import { z } from "zod";
import { PAGE_DESIGNS, type PageContent, type PageDesign } from "./book";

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
  const scenes = Object.entries(e.scenes ?? {}).flatMap(([n, s]) => {
    const kept = Object.fromEntries(Object.entries(s).filter(([, v]) => v));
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
      out.push({ ...p, title: edits.title || p.title, photo: chosen ?? p.photo });
      if (edits.dedication) out.push({ kind: "dedication", text: edits.dedication });
    } else if (p.kind === "scene") {
      const e = edits.scenes?.[String(p.scene)];
      out.push({
        ...p,
        caption: e?.caption || p.caption,
        dialogue: e?.dialogue || p.dialogue,
        ...(e?.memory ? { memory: e.memory } : {}),
        // A speech-bubble page needs words in the bubble.
        layout: p.layout === "bubble" && !(e?.dialogue || p.dialogue) ? "framed" : p.layout,
      });
    } else if (p.kind === "end") {
      out.push({ ...p, scenes, ...(edits.ending ? { message: edits.ending } : {}) });
    } else out.push(p);
  }
  return out;
}
