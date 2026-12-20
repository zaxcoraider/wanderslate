import { test } from "node:test";
import assert from "node:assert/strict";
import { distanceLabel, nextScene, remaining, walkBetween, type ProgressScene } from "../src/lib/trip-progress";

const at = (i: number, lat: number | null, status: ProgressScene["status"] = "todo", kept: string | null = null): ProgressScene => ({
  id: "s" + i,
  order_index: i,
  status,
  kept_photo_id: kept,
  landmark_lat: lat,
  landmark_lng: lat == null ? null : 114.17,
});

test("next scene skips kept and skipped scenes, not shot-but-unkept ones", () => {
  const scenes = [at(2, 22.3), at(0, 22.3, "approved", "p0"), at(1, 22.3, "shot")];
  assert.equal(nextScene(scenes, new Set())?.id, "s1");
  const kept = [at(0, 22.3, "approved", "p0"), at(1, 22.3), at(2, 22.3)];
  assert.equal(nextScene(kept, new Set(["s1"]))?.id, "s2");
  assert.equal(nextScene(kept, new Set(["s1", "s2"])), null);
});

test("remaining time walks only between scenes still to do", () => {
  // 0.001° latitude ≈ 111 m straight, 145 m with the street allowance → 3 min.
  const scenes = [at(0, 22.3, "approved", "p0"), at(1, 22.301), at(2, 22.302)];
  const r = remaining(scenes, new Set());
  assert.deepEqual(r, { scenes: 2, walk: 3, shoot: 20, total: 23 });
  assert.deepEqual(remaining(scenes, new Set(["s1", "s2"])), { scenes: 0, walk: 0, shoot: 0, total: 0 });
});

test("walks need map positions on both ends", () => {
  assert.equal(walkBetween(at(0, null), at(1, 22.3)), null);
  assert.equal(walkBetween(at(0, 22.3), undefined), null);
  assert.equal(walkBetween(at(0, 22.3), at(1, 22.3))?.minutes, 1);
  assert.equal(distanceLabel(144), "140 m");
  assert.equal(distanceLabel(1260), "1.3 km");
});
