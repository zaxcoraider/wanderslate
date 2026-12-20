import assert from "node:assert/strict";
import { test } from "node:test";
import { cameraShy, inferDirection, propName, seated, soloSteps, POSES } from "../src/lib/direction";
import { templateScenes } from "../src/lib/template-script";
import { STORY_STYLES } from "../src/lib/schemas";

test("pose and framing come from the card's own words", () => {
  assert.deepEqual(inferDirection({ pose: "Walk toward the camera, eyes ahead.", angle: "Wide, from the front." }), {
    pose: "walk-toward", frame: "landscape", height: "eye", spot: "left", size: "wide",
  });
  assert.equal(inferDirection({ pose: "Sit, check your watch.", angle: "Mid shot, slightly above." }).height, "high");
  assert.equal(inferDirection({ pose: "Crouch, examine the ground.", angle: "Low, from the side." }).pose, "crouch");
  assert.equal(inferDirection({ pose: "Crouch, examine the ground.", angle: "Low, from the side." }).height, "low");
  assert.equal(inferDirection({ pose: "Half-turned, glancing back.", angle: "Low, from the left." }).spot, "right");
  assert.equal(inferDirection({ pose: "Hands in motion, face calm.", angle: "Close, hands in focus." }).pose, "hands");
  assert.equal(inferDirection({ pose: null, angle: null }).pose, "stand");
});
test("every ready-made card gets a valid direction and alternatives", () => {
  for (const style of STORY_STYLES)
    for (const c of templateScenes(style, 8)) {
      const d = inferDirection(c);
      assert.ok(POSES.includes(d.pose), style + ": " + c.pose);
      assert.equal(seated(d).pose, "sit");
      assert.equal(cameraShy(d, c.prop).length, 2);
      assert.ok(cameraShy(d, c.prop).every((s) => s.direction.pose !== "stand" || s.direction.size === "wide"));
      assert.equal(soloSteps(d).length, 3);
    }
});
test("prop names read naturally after 'hold the'", () => {
  assert.equal(propName("A map, folded small."), "map, folded small");
  assert.equal(propName("One flower."), "flower");
  assert.equal(propName("Sunglasses."), "sunglasses");
});
