import { z } from "zod";
import type { StoryStyle } from "@/lib/schemas";

// Prompts for AI page art (rules.md 1.2: places, objects, textures and borders only; never people).
// Every picture is shared: a cover per city and style, and a sticker per landmark and style.

const LOOK: Record<StoryStyle, { objects: string; colours: string; finish: string }> = {
  adventure: {
    objects: "an antique brass compass, a folded map with a dashed route line, a small vintage airplane, a leather suitcase, a wooden signpost with blank arrows",
    colours: "teal, navy and warm tan",
    finish: "soft vintage watercolor and fine ink lines",
  },
  heist: {
    objects: "an old iron key ring, a safe combination dial, rolled blueprints, a fedora hat, a vintage getaway car, scattered playing cards",
    colours: "deep navy, steel grey and a touch of crimson",
    finish: "moody watercolor wash with crisp ink lines, like a film-noir storyboard",
  },
  romance: {
    objects: "climbing roses, a love letter with a wax seal, two teacups, a vintage bicycle with a flower basket, warm string lights, pressed flowers",
    colours: "dusty rose, blush, cream and sage green",
    finish: "delicate soft watercolor with gentle ink outlines",
  },
  mystery: {
    objects: "a magnifying glass, a trail of footprints, an old brass key, a lantern, a pocket watch, a folded note with a red string",
    colours: "ink blue, mustard yellow and sepia",
    finish: "atmospheric watercolor and ink, like a vintage detective novel",
  },
  comedy: {
    objects: "a banana peel, an umbrella blown inside out, a melting ice-cream cone, a runaway hat, bright balloons, confetti",
    colours: "coral, sunny yellow and sky blue",
    finish: "playful cartoon watercolor with bouncy ink lines",
  },
  scifi: {
    objects: "a small retro rocket, ringed planets, a flying saucer, glowing portal rings, twinkling stars, thin circuit lines",
    colours: "violet, cosmic blue and mint glow",
    finish: "dreamy watercolor with neon ink accents, retro-futuristic",
  },
};

const NEVER = "No text, no letters, no numbers, no words, no signs with writing, no logos, no watermark, no people, no faces, no hands (statues that are part of a landmark are fine).";

/** "Paris, Île-de-France, France" → "Paris, France" (what the art is about). */
export function cityOf(place: string) {
  const parts = place
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.length > 1 ? `${parts[0]}, ${parts[parts.length - 1]}` : (parts[0] ?? place);
}

export function coverPrompt(style: StoryStyle, place: string) {
  const l = LOOK[style];
  return `Portrait travel photo-book cover page, tall 2:3 format, ${l.finish} on warm cream paper. A decorative border arranged ONLY around the edges and corners, made of the famous landmarks and local street details of ${cityOf(place)} together with ${l.objects}. The large center of the page (about 60 percent of the width and height) is completely empty plain cream paper, reserved for a title. Colours: ${l.colours}. ${NEVER}`;
}

export function pagePrompt(style: StoryStyle, place: string) {
  const l = LOOK[style];
  return `Using exactly the same art style, paper and colours as the attached cover, make a matching INSIDE page for the same photo book: portrait 2:3, a thin elegant painted border around all four edges, and only a few small objects in the four corners (small details of ${cityOf(place)} and ${l.objects.split(", ").slice(0, 2).join(" and ")}), all kept inside the outer 10 percent of the page. The whole inside of the page (about 80 percent of the width and height) is completely empty plain cream paper with nothing on it. ${NEVER}`;
}

export function stickerPrompt(style: StoryStyle, landmark: string, place: string) {
  const l = LOOK[style];
  return `A single die-cut travel sticker of ${landmark} in ${cityOf(place)}, shown as the real place looks, ${l.finish}, colours leaning to ${l.colours}, a thick clean white die-cut sticker border, flat with no drop shadow, centered on a flat pure white (#FFFFFF) background. ${NEVER}`;
}

/** Nova checks each picture before anyone sees it. */
export const artCheckSchema = z.object({
  has_text: z.boolean().describe("Any readable letters, words or numbers anywhere"),
  figures: z.enum(["none", "statue_or_sculpture", "real_person"]).describe("Human figures: none at all; only statues, sculptures or carvings (stone, metal, part of a monument); or any real living person, face or hand"),
  has_logo: z.boolean().describe("Any brand logo or watermark"),
  middle_empty: z.boolean().describe("For a cover or page: the central area is plain empty paper. For a sticker: true"),
  subject_ok: z.boolean().describe("It shows what was asked (a decorative border, or the named landmark)"),
});
export type ArtCheck = z.infer<typeof artCheckSchema>;

export function artCheckPrompt(kind: "cover" | "page" | "sticker", subject: string) {
  const what =
    kind === "sticker"
      ? `a sticker of ${subject} on a white background`
      : `a ${kind === "cover" ? "book cover" : "book page"} border for ${subject}, with the central area left as plain empty paper`;
  return `This image should be ${what}. Look carefully and answer each check honestly. Small decorative squiggles are not text.`;
}

export const artPasses = (c: ArtCheck) => !c.has_text && c.figures !== "real_person" && !c.has_logo && c.middle_empty && c.subject_ok;
