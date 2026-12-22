import assert from "node:assert/strict";
import { test } from "node:test";
import { noteIsEmpty, noteSchema, tidyNote } from "@/server/prompts/note";

test("a note of \"None\" doesn't throw the whole answer away", () => {
  const answer = { person_visible: false, setting_matches: true, pose_matches: false, framing_ok: true, lighting_ok: true, match_score: 1, composition_tip: "None", light_tip: "None", note: "None" };
  assert.ok(noteSchema.safeParse(answer).success);
  for (const n of ["None", "none.", "N/A", "", " ok "]) assert.ok(noteIsEmpty(n), n);
  assert.ok(!noteIsEmpty("None of the tower fits; step back."));
  assert.equal(tidyNote(""), "");
});
