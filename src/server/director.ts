import "server-only";

import { generateText, Output } from "ai";
import { aiResting, estimateCost, noteAiFailure, noteAiSuccess, storyModel } from "./ai";
import { AI_TIMEOUT_MS } from "./config";
import { comparePrompt, compareSchema, noteFromChecks, noteIsEmpty, noteIsSafe, tidyNote, tidyWhy, notePrompt, noteSchema, verdictFrom, type NoteChecks, type NoteOptions, type ShotCardForNote, type Verdict } from "./prompts/note";

export type DirectorNote = {
  verdict: Verdict | null;
  note: string;
  checks: NoteChecks | null;
  source: "ai" | "fallback";
  costEstimate: number;
};

const FALLBACK_NOTE = "The director stepped out for a moment. Compare your shot with the card, and keep it if you like it.";

/**
 * Checks one photo (the small review copy, JPEG bytes) against its shot card.
 * Never throws: on a timeout or a bad answer it returns a friendly fallback with no verdict.
 */
export async function reviewPhoto(card: ShotCardForNote, jpeg: Uint8Array, options: NoteOptions = {}): Promise<DirectorNote> {
  const p = notePrompt(card, options);
  let cost = 0;
  // The AI service is down right now: the friendly fallback at once, not after a timeout.
  if (aiResting()) return { verdict: null, note: FALLBACK_NOTE, checks: null, source: "fallback", costEstimate: 0 };
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await generateText({
        model: storyModel,
        instructions: p.instructions,
        messages: [
          {
            role: "user",
            content: [
              { type: "file", mediaType: "image/jpeg", data: jpeg },
              { type: "text", text: p.prompt },
            ],
          },
        ],
        output: Output.object({ schema: noteSchema }),
        temperature: attempt === 1 ? 0.4 : 0.1,
        maxOutputTokens: 450,
        timeout: { totalMs: AI_TIMEOUT_MS },
      });
      cost += estimateCost(res.usage);
      const checks = res.output;
      const verdict = verdictFrom(checks, options);
      // A note about the person instead of the shot is never shown (rules.md 2.4).
      let note = tidyNote(checks.note);
      // Wrong place, too dark or nobody there: the plain fix from the checks is clearer than any model wording.
      const basic = !checks.lighting_ok || !checks.setting_matches || (!options.scenery && !checks.person_visible);
      if (basic || noteIsEmpty(note)) note = noteFromChecks(checks, card, options);
      else if (!noteIsSafe(note)) {
        if (attempt === 1) continue;
        note = noteFromChecks(checks, card, options);
      }
      noteAiSuccess();
      return { verdict, note, checks, source: "ai", costEstimate: cost };
    } catch (err) {
      console.error(`director: attempt ${attempt} failed`, err instanceof Error ? err.message : err);
      noteAiFailure(err);
      if (err instanceof Error && /timeout|abort/i.test(err.name + err.message)) break;
    }
  }
  return { verdict: null, note: FALLBACK_NOTE, checks: null, source: "fallback", costEstimate: cost };
}

export type TakeImage = { number: number; jpeg: Uint8Array };
export type Comparison = { best: number; why: string; costEstimate: number } | { best: null; why: string; costEstimate: number };

/** Compares two to four takes of one scene. Never throws; on failure returns no pick and a friendly line. */
export async function compareTakes(card: ShotCardForNote, takes: TakeImage[]): Promise<Comparison> {
  const numbers = takes.map((t) => t.number);
  const p = comparePrompt(card, numbers);
  let cost = 0;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await generateText({
        model: storyModel,
        instructions: p.instructions,
        messages: [
          {
            role: "user",
            content: [
              ...takes.flatMap((t) => [
                { type: "text" as const, text: `Take ${t.number}:` },
                { type: "file" as const, mediaType: "image/jpeg", data: t.jpeg },
              ]),
              { type: "text", text: p.prompt },
            ],
          },
        ],
        output: Output.object({ schema: compareSchema(numbers) }),
        temperature: attempt === 1 ? 0.3 : 0.1,
        maxOutputTokens: 300,
        timeout: { totalMs: AI_TIMEOUT_MS },
      });
      cost += estimateCost(res.usage);
      const why = tidyWhy(res.output.why);
      if (!noteIsSafe(why)) {
        if (attempt === 1) continue;
        return { best: res.output.best, why: `Take ${res.output.best} follows the shot card most closely.`, costEstimate: cost };
      }
      return { best: res.output.best, why, costEstimate: cost };
    } catch (err) {
      console.error(`compare: attempt ${attempt} failed`, err instanceof Error ? err.message : err);
      if (err instanceof Error && /timeout|abort/i.test(err.name + err.message)) break;
    }
  }
  return { best: null, why: "The director couldn't compare these right now. Look at them side by side and keep your favourite.", costEstimate: cost };
}
