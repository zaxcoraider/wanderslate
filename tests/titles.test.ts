import assert from "node:assert/strict";
import { test } from "node:test";
import { sceneTitle } from "../src/lib/titles";

test("scene titles drop the place name they repeat", () => {
  assert.equal(sceneTitle("The Start: Lei Cheng Uk Han Tomb Museum", "Lei Cheng Uk Han Tomb Museum"), "The Start");
  assert.equal(sceneTitle("Serene Pause: Baoguo Si Xianggang Fojiao Wenhua Xiehui", "Baoguo Si Xianggang Fojiao Wenhua Xiehui"), "Serene Pause");
  assert.equal(sceneTitle("Lost at the Gateway of India", "Gateway of India"), "Lost");
  assert.equal(sceneTitle("Gateway of India — the handoff", "Gateway of India"), "The handoff");
  assert.equal(sceneTitle("The lantern key", "Yasaka Pagoda"), "The lantern key");
  // Only the place name: keep it rather than show nothing.
  assert.equal(sceneTitle("Yasaka Pagoda", "Yasaka Pagoda"), "Yasaka Pagoda");
  // Regex characters in names are safe.
  assert.equal(sceneTitle("Clue: St. Paul's (Ruins)", "St. Paul's (Ruins)"), "Clue");
});
