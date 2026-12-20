import "server-only";

import { z } from "zod";

// The director's note rubric (architecture.md section 7, rules.md 2.4).
// The model only answers yes/no questions about the photo and writes one short line.
// The verdict is decided in code from the checks, so it is predictable and testable.

export const noteSchema = z.object({
  person_visible: z.boolean().describe("A person is clearly in the photo (not just a hand or a tiny distant figure)"),
  setting_matches: z.boolean().describe("The background plausibly fits the named place (a landmark, building, garden or street that could be it)"),
  pose_matches: z.boolean().describe("The pose roughly follows the shot card (generous: the idea is there, not exact)"),
  framing_ok: z.boolean().describe("Both the person and the setting are visible; the person is not cut off at the head"),
  lighting_ok: z.boolean().describe("The person can be seen; the photo is not too dark, blurred or blown out"),
  note: z
    .string()
    .min(5)
    .max(400)
    .describe("One short sentence (under 25 words), a film director's voice, about framing, pose, angle, light or setting only. If something is wrong, say the single most useful fix."),
});
export type NoteChecks = z.infer<typeof noteSchema>;

export type ShotCardForNote = {
  landmark_name: string;
  scene_title: string;
  pose: string | null;
  angle: string | null;
  expression: string | null;
  prop: string | null;
};

/** Text inside <data> tags is untrusted input (AI-written cards and map names). */
function fence(label: string, value: string | null) {
  return `<data name="${label}">${(value ?? "none").replace(/[<>]/g, "")}</data>`;
}

/** Scenery-only: the traveller chose to leave people out of this shot, so a person is optional. */
export type NoteOptions = { scenery?: boolean };

const SCENERY = `This is a SCENERY-ONLY shot: the traveller chose to leave people out. A person is optional, never ask for one.
Answer person_visible honestly, but judge the shot on the place, framing and light. framing_ok means the landmark is well placed and not cut off.
Ignore the pose, look and prop on the card. If everything works, praise the composition of the place.`;

export function notePrompt(card: ShotCardForNote, options: NoteOptions = {}) {
  return {
    instructions: `You are a kind, encouraging film director checking one photo taken on a phone for a travel film.
Compare the photo with the shot card and answer each check honestly. Be generous: a phone photo by a traveller, not a studio shot.
Your note talks ONLY about framing, pose, camera angle, light and setting.
Never mention or judge the person's looks, face, body, weight, skin, hair, age, clothes or attractiveness.
Never say "he", "she", "him" or "her"; speak to the traveller as "you".
If everything works, praise one concrete thing about the shot. Otherwise give the single most useful fix ("Step left so the gate is behind you").
Plain English, one short sentence under 25 words, no emojis, no quotes.${options.scenery ? "\n" + SCENERY : ""}`,
    prompt: `Shot card:
Place: ${fence("place", card.landmark_name)}
Scene: ${fence("scene", card.scene_title)}
Pose: ${fence("pose", card.pose)}
Angle: ${fence("angle", card.angle)}
Look: ${fence("look", card.expression)}
Prop: ${fence("prop", card.prop)}
Check the attached photo against this card.`,
  };
}

/** Words that would mean the note is about the person, not the shot. Such notes are thrown away. */
const OFF_LIMITS =
  /\b(beautiful|pretty|handsome|cute|gorgeous|attractive|ugly|sexy|hot|fat|thin|skinny|slim|weight|skin|hair|makeup|old|young|age|wrinkle|outfit|dress|shirt|clothes|he|she|him|her|his|hers)\b/i;

/** Keeps the note to its first sentence and at most 160 characters (the model sometimes runs long). */
export function tidyNote(note: string) {
  const first = note.trim().match(/^.*?[.!?](\s|$)/)?.[0]?.trim() ?? note.trim();
  const clipped = first.length <= 160 ? first : first.slice(0, 157).replace(/\s+\S*$/, "") + "…";
  return clipped[0]!.toUpperCase() + clipped.slice(1);
}

export function noteIsSafe(note: string) {
  return !OFF_LIMITS.test(note);
}

export type Verdict = "approve" | "retake";

/** The person, the place and enough light are must-haves (no person needed for scenery-only). Pose and framing are advice only. */
export function verdictFrom(c: NoteChecks, options: NoteOptions = {}): Verdict {
  return (options.scenery || c.person_visible) && c.setting_matches && c.lighting_ok ? "approve" : "retake";
}

/** A plain note built from the checks, used when the model's own note breaks the rules. */
export function noteFromChecks(c: NoteChecks, card: ShotCardForNote, options: NoteOptions = {}): string {
  if (!c.lighting_ok) return "Too dark or blurry to read. Find more light, hold still, and take it again.";
  if (options.scenery) {
    if (!c.setting_matches) return `Point the camera at ${card.landmark_name} so we know where we are.`;
    if (!c.framing_ok) return `Step back so all of ${card.landmark_name} fits in the frame.`;
    return "A clean shot of the place. That's a wrap for this scene.";
  }
  if (!c.person_visible) return "We can't see you in this one. Step into the frame and take it again.";
  if (!c.setting_matches) return `Get ${card.landmark_name} into the background so we know where we are.`;
  if (!c.framing_ok) return "Step back a little so both you and the place fit in the frame.";
  if (!c.pose_matches) return "Good take. If you have a moment, try the pose from the shot card once more.";
  return "That's the shot. Moving on.";
}
