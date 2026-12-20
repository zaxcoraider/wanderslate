import assert from "node:assert/strict";
import { test } from "node:test";
import { CONCEPTS, conceptFor, readStory, storyLabel, withStory } from "../src/lib/story-options";
import { DEFAULT_PLAN, readPlan } from "../src/lib/planner";
import { STORY_STYLES } from "../src/lib/schemas";

test("every style has three original concepts with unique ids", () => {
  for (const style of STORY_STYLES) {
    assert.equal(CONCEPTS[style].length, 3);
    assert.equal(new Set(CONCEPTS[style].map((c) => c.id)).size, 3);
    assert.equal(conceptFor(style, "nope").id, CONCEPTS[style][0]!.id);
  }
});
test("story choices ride along with the plan without breaking it", () => {
  const story = { concept: "loop", tone: "Dramatic", occasion: "Birthday" } as const;
  // A Quick trip keeps only story choices, and is never mistaken for a walk plan.
  const quick = withStory(null, story);
  assert.deepEqual(readStory(quick), story);
  assert.equal(readPlan(quick), null);
  // A planned walk keeps both.
  const planned = withStory(DEFAULT_PLAN, story);
  assert.deepEqual(readStory(planned), story);
  assert.deepEqual(readPlan(planned), DEFAULT_PLAN);
  // No choices: nothing extra is stored.
  assert.equal(withStory(null, {}), null);
  assert.deepEqual(withStory(DEFAULT_PLAN, {}), DEFAULT_PLAN);
  // Bad data is ignored, never trusted.
  assert.deepEqual(readStory({ story: { tone: "Spooky" } }), {});
  assert.deepEqual(readStory(null), {});
});
test("the summary label names the choices", () => {
  assert.equal(storyLabel("scifi", { concept: "loop", tone: "Dramatic", intensity: "Full", occasion: "Birthday" }), "The time loop · Dramatic · Full · Birthday");
  assert.equal(storyLabel("mystery", {}), "The anonymous tip");
});
