import { z } from "zod";
import type { StoryStyle } from "./schemas";

// Story choices made on the style step: a starting concept, tone, intensity and a special occasion.
// Stored inside diaries.preferences under "story" (so Quick trips without a walk plan can keep them too).

export const TONES = ["Playful", "Relaxed", "Serious", "Dramatic"] as const;
export const INTENSITIES = ["Light", "Medium", "Full"] as const;
export const OCCASIONS = ["Birthday", "Anniversary", "Honeymoon", "Graduation", "Farewell", "Reunion"] as const;

/** Three starting ideas per style. The first is the style's classic premise. All original. */
export const CONCEPTS: Record<StoryStyle, { id: string; name: string; premise: string }[]> = {
  adventure: [
    { id: "map", name: "The old map", premise: "An old map of the city marks a hidden treasure. Follow it stop by stop." },
    { id: "compass", name: "The wishing compass", premise: "A compass that points to whatever you want most. Today it points across the city." },
    { id: "postcards", name: "The postcard trail", premise: "Postcards from a stranger lead you from one landmark to the next." },
  ],
  heist: [
    { id: "job", name: "One perfect job", premise: "You are casing the city for one perfect, harmless job." },
    { id: "swap", name: "The swap", premise: "Return a 'borrowed' trinket to its place before anyone notices it was gone." },
    { id: "decoy", name: "The decoy", premise: "You are the distraction. The real job is happening somewhere else, and you must keep everyone looking at you." },
  ],
  romance: [
    { id: "letters", name: "Letters home", premise: "You are writing letters to someone far away, one from every stop." },
    { id: "promise", name: "The promise", premise: "Long ago you promised to come back here. Today you keep that promise." },
    { id: "notes", name: "Notes from a stranger", premise: "Someone who loves this city left notes for whoever finds them. You found the first one." },
  ],
  mystery: [
    { id: "tip", name: "The anonymous tip", premise: "An anonymous message says something is hidden in the city. Find it." },
    { id: "photo", name: "The missing photograph", premise: "An old photograph of this city turns up with no name on it. Find where it was taken, and why." },
    { id: "guestbook", name: "Your name in the guestbook", premise: "Someone signed a guestbook here yesterday with your name. Who, and why?" },
  ],
  comedy: [
    { id: "day", name: "The perfect day", premise: "You planned the perfect day. Nothing goes to plan, in the best way." },
    { id: "tour", name: "The wrong tour", premise: "You joined the wrong tour by mistake and decide to go along with it." },
    { id: "souvenir", name: "The souvenir hunt", premise: "You need one very specific souvenir, and it keeps getting away." },
  ],
  scifi: [
    { id: "future", name: "Visitor from the future", premise: "You arrive from the future to collect data about this city's past." },
    { id: "loop", name: "The time loop", premise: "The day restarts at every landmark. Something here will break the loop." },
    { id: "signal", name: "Signal from the past", premise: "Your phone picks up messages sent from this city long ago." },
  ],
};

export const storyOptionsSchema = z.object({
  concept: z.string().max(20).optional(),
  tone: z.enum(TONES).optional(),
  intensity: z.enum(INTENSITIES).optional(),
  occasion: z.enum(OCCASIONS).optional(),
});
export type StoryOptions = z.infer<typeof storyOptionsSchema>;

/** The story choices saved in a trip's preferences, or none. */
export function readStory(preferences: unknown): StoryOptions {
  const raw = preferences && typeof preferences === "object" ? (preferences as { story?: unknown }).story : undefined;
  return storyOptionsSchema.safeParse(raw ?? {}).data ?? {};
}

/** Puts story choices next to the walk plan without changing the plan's own shape. */
export function withStory<T extends object>(plan: T | null, story: StoryOptions): (T & { story?: StoryOptions }) | { story: StoryOptions } | null {
  const has = Object.values(story).some(Boolean);
  if (!plan) return has ? { story } : null;
  return has ? { ...plan, story } : plan;
}

export function conceptFor(style: StoryStyle, id?: string) {
  return CONCEPTS[style].find((c) => c.id === id) ?? CONCEPTS[style][0]!;
}

/** A short label for summaries: "The time loop · Dramatic · Full · Birthday". */
export function storyLabel(style: StoryStyle, story: StoryOptions) {
  return [conceptFor(style, story.concept).name, story.tone, story.intensity, story.occasion].filter(Boolean).join(" · ");
}
