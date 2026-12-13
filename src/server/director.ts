import "server-only";

import { generateText, Output } from "ai";
import { estimateCost, storyModel } from "./ai";
import { AI_TIMEOUT_MS } from "./config";
import { noteFromChecks, noteIsSafe, notePrompt, noteSchema, verdictFrom, type NoteChecks, type ShotCardForNote, type Verdict } from "./prompts/note";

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
export async function reviewPhoto(card: ShotCardForNote, jpeg: Uint8Array): Promise<DirectorNote> {
  const p = notePrompt(card);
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
              { type: "file", mediaType: "image/jpeg", data: jpeg },
              { type: "text", text: p.prompt },
            ],
          },
        ],
        output: Output.object({ schema: noteSchema }),
        temperature: attempt === 1 ? 0.4 : 0.1,
        maxOutputTokens: 300,
        timeout: { totalMs: AI_TIMEOUT_MS },
      });
      cost += estimateCost(res.usage);
      const checks = res.output;
      const verdict = verdictFrom(checks);
      // A note about the person instead of the shot is never shown (rules.md 2.4).
      let note = checks.note.trim();
      if (!noteIsSafe(note)) {
        if (attempt === 1) continue;
        note = noteFromChecks(checks, card);
      }
      return { verdict, note: note[0]!.toUpperCase() + note.slice(1), checks, source: "ai", costEstimate: cost };
    } catch (err) {
      console.error(`director: attempt ${attempt} failed`, err instanceof Error ? err.message : err);
      if (err instanceof Error && /timeout|abort/i.test(err.name + err.message)) break;
    }
  }
  return { verdict: null, note: FALLBACK_NOTE, checks: null, source: "fallback", costEstimate: cost };
}
