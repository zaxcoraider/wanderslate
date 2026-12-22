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
  match_score: z.number().int().min(1).max(5).describe("How closely the photo follows the scene on the card: 1 = not at all, 3 = the idea is there, 5 = exactly as written"),
  composition_tip: z
    .string()
    .max(200)
    .describe("A camera tip that would make the next take stronger: where the phone goes, how high, how far, what to fit in the frame. It must differ from the note. Write 'None' only if match_score is 5"),
  light_tip: z
    .string()
    .max(200)
    .describe("A light or background tip for the next take: face the light, move so the sun is behind the phone, wait for people to pass, lose the clutter behind. Write 'None' only if the light and background are already ideal"),
  // No minimum: with nobody in the photo the model sometimes writes "None". The checks still hold the answer, so
  // code writes the note (noteIsEmpty) instead of throwing the answer away and paying for a second one.
  note: z
    .string()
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

const SCENERY = `IMPORTANT: this is a SCENERY-ONLY shot. The traveller chose to leave people out of it.
Never ask anyone to pose, turn, look, stand or step in, and never comment on a person, even if one is visible.
Judge only the place: is it the landmark, is it well placed and not cut off (framing_ok), is the light good.
pose_matches means the shot shows the place the card describes. The note and tips talk about the camera and the place only
("Step back so the whole dome fits", "Wait for the cloud to pass for brighter stone").`;

export function notePrompt(card: ShotCardForNote, options: NoteOptions = {}) {
  // Scenery-only: the person's directions are left out entirely, so the model can't fall back on them.
  if (options.scenery) card = { ...card, pose: "No person: the landmark on its own", expression: null, prop: null };
  return {
    instructions: `You are a kind, encouraging film director checking one photo taken on a phone for a travel film.
Compare the photo with the shot card and answer each check honestly. Be generous: a phone photo by a traveller, not a studio shot.
Your note talks ONLY about framing, pose, camera angle, light and setting.
Never mention or judge the person's looks, face, body, weight, skin, hair, age, clothes or attractiveness.
Never say "he", "she", "him" or "her"; speak to the traveller as "you".
If everything works, praise one concrete thing about the shot. Otherwise give the single most useful fix, naming something actually in this photo or on this card (never a generic example).
The two tips must be specific to this photo (where to move, which way to face, what to keep out of the background), never generic advice. When the match score is below 5, at least one tip must be a real change, never "None". Say "None" only when that tip isn't needed.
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
  if (!first) return "";
  const clipped = first.length <= 160 ? first : first.slice(0, 157).replace(/\s+\S*$/, "") + "…";
  return clipped[0]!.toUpperCase() + clipped.slice(1);
}

/** The model had nothing to say ("None", "N/A", a stray word). */
export function noteIsEmpty(note: string) {
  return note.trim().length < 5 || /^(none|n\/a|no note)\b[.!]?$/i.test(note.trim());
}

export function noteIsSafe(note: string) {
  return !OFF_LIMITS.test(note);
}

/** The extra detail shown under a note: the match score and up to two safe, short tips. */
export function noteExtras(checks: unknown): { score: number | null; tips: string[] } {
  const c = z
    .object({ match_score: z.number().int().min(1).max(5).optional(), composition_tip: z.string().optional(), light_tip: z.string().optional() })
    .safeParse(checks);
  if (!c.success) return { score: null, tips: [] };
  const tips = [c.data.composition_tip, c.data.light_tip]
    .filter((t): t is string => !!t && t.trim().length > 4 && !/^none\b/i.test(t.trim()))
    .map(tidyNote)
    .filter(noteIsSafe);
  return { score: c.data.match_score ?? null, tips };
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

// ── Comparing takes ──────────────────────────────────────────────────────
// The director looks at up to four takes of one scene and says which composition works best, and why.
// The traveller always chooses: this is advice, never an automatic pick.

export function compareSchema(numbers: number[]) {
  return z.object({
    best: z
      .number()
      .int()
      .refine((n) => numbers.includes(n), "must be one of the take numbers")
      .describe("The take number with the strongest composition for this scene"),
    why: z
      .string()
      .min(10)
      .max(400)
      .describe("One or two short sentences: why that composition works better than the others (framing, pose, angle, light, setting only)"),
  });
}

export function comparePrompt(card: ShotCardForNote, numbers: number[]) {
  return {
    instructions: `You are a kind film director choosing between takes of one scene for a travel film shot on a phone.
Each photo is labelled with its take number. Pick the take whose composition best tells this scene, then explain why it works better than the others.
Talk ONLY about framing, pose, camera angle, light and setting. Name the take numbers when you compare ("Take 3 keeps the gate fully in frame; take 2 cuts it off").
Never mention or judge the person's looks, face, body, weight, skin, hair, age, clothes or attractiveness. Never say "he", "she", "him" or "her".
Plain English, at most two short sentences, no emojis, no quotes.`,
    prompt: `Shot card:
Place: ${fence("place", card.landmark_name)}
Scene: ${fence("scene", card.scene_title)}
Pose: ${fence("pose", card.pose)}
Angle: ${fence("angle", card.angle)}
The takes are numbered ${numbers.join(", ")}. Choose one.`,
  };
}

/** Up to two sentences, at most 260 characters. */
export function tidyWhy(text: string) {
  const two = text.trim().match(/^(.*?[.!?])(\s+.*?[.!?])?(\s|$)/)?.slice(1, 3).join("").trim() || text.trim();
  return two.length <= 260 ? two : two.slice(0, 257).replace(/\s+\S*$/, "") + "…";
}
