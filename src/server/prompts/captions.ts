import "server-only";

import { z } from "zod";
import type { StoryStyle } from "@/lib/schemas";

// Diary captions: the shot card was the plan, the caption is the memory.
// The model never sees the photos, so it must not describe them (no looks, no clothes, no faces).

export function captionsSchema(count: number) {
  return z.object({
    cover_quote: z.string().min(5).max(400).describe("One line for the cover, like a film poster tagline"),
    end_line: z.string().min(5).max(400).describe("The last line of the storybook, a quiet ending"),
    captions: z.array(z.string().min(5).max(400)).length(count).describe(`Exactly ${count} captions, one per scene, in order`),
  });
}
export type Captions = z.infer<ReturnType<typeof captionsSchema>>;

const VOICE: Record<StoryStyle, string> = {
  heist: "A case-file log written after the job: dry, confident, a little smug. Short sentences.",
  romance: "A letter or diary entry written that evening: warm, tender, specific small details.",
  mystery: "Noir narration from the detective's notebook: moody, clipped, curious.",
  adventure: "An explorer's field journal: bold, curious, full of wonder and small discoveries.",
  comedy: "A funny travel blog written that night: light, self-teasing, kind, with a small punchline.",
  scifi: "A time traveller's mission log: wide-eyed notes about the strange, wonderful past.",
};

export type SceneForCaption = { landmark_name: string; scene_title: string; story_beat: string | null; dialogue: string | null };

function fence(label: string, value: string | null) {
  return `<data name="${label}">${(value ?? "").replace(/[<>]/g, "")}</data>`;
}

export function captionsPrompt(style: StoryStyle, title: string, logline: string | null, placeName: string, scenes: SceneForCaption[]) {
  const list = scenes
    .map((s, i) => `${i + 1}. ${fence("place", s.landmark_name)} ${fence("scene", s.scene_title)} ${fence("beat", s.story_beat)} ${fence("line", s.dialogue)}`)
    .join("\n");
  return {
    instructions: `You write the captions for a finished travel storybook. ${VOICE[style]}
Write in the past tense, as "I" (the traveller remembering the day). Never use he, she, him or her for the traveller.
Each caption is one or two short sentences (under 30 words) and names or hints at the place.
A caption tells what happened there. It never repeats the scene's line, which is already printed on the page.
You cannot see the photos: never describe what the person looks like, wears, or how the photo looks.
Plain English, no emojis, no hashtags, no quotes around lines.`,
    prompt: `Film: ${fence("title", title)}
Premise: ${fence("logline", logline)}
City: ${fence("place", placeName)}
Scenes in order:
${list}
Return a cover quote, an end line, and exactly ${scenes.length} captions in the same order.`,
  };
}

/** Keeps a caption to two sentences and 200 characters. */
export function tidyCaption(text: string) {
  const t = text.trim().replace(/^["“]|["”]$/g, "");
  const two = t.match(/^(.*?[.!?])(\s+.*?[.!?])?(\s|$)/)?.[0]?.trim() ?? t;
  const clipped = two.length <= 200 ? two : two.slice(0, 197).replace(/\s+\S*$/, "") + "…";
  return clipped ? clipped[0]!.toUpperCase() + clipped.slice(1) : clipped;
}
