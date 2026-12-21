// Unit tests for the app's core rules (no network, no database). Run: npm test
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { actStarts } from "@/lib/book";
import { fitMap } from "@/lib/map-fit";
import { newDiarySchema, PHOTO_MAX_BYTES, SCENE_MAX, SCENE_MIN, STORY_STYLES, uploadRequestSchema } from "@/lib/schemas";
import { templateScenes } from "@/lib/template-script";

const trip = { place_name: "Kyoto", style: "mystery", scene_count: 6, place_lat: 35.0, place_lng: 135.77 };

describe("new trip form", () => {
  it("accepts a normal trip", () => assert.ok(newDiarySchema.safeParse(trip).success));
  it("trims and rejects a 1-letter place", () => assert.equal(newDiarySchema.safeParse({ ...trip, place_name: "  K " }).success, false));
  it("rejects an unknown style", () => assert.equal(newDiarySchema.safeParse({ ...trip, style: "horror" }).success, false));
  it(`keeps scenes between ${SCENE_MIN} and ${SCENE_MAX}`, () => {
    assert.equal(newDiarySchema.safeParse({ ...trip, scene_count: SCENE_MIN - 1 }).success, false);
    assert.equal(newDiarySchema.safeParse({ ...trip, scene_count: SCENE_MAX + 1 }).success, false);
    assert.equal(newDiarySchema.safeParse({ ...trip, scene_count: 5.5 }).success, false);
  });
  it("rejects impossible coordinates", () => assert.equal(newDiarySchema.safeParse({ ...trip, place_lat: 91 }).success, false));
  it("allows a typed place with no coordinates", () => assert.ok(newDiarySchema.safeParse({ ...trip, place_lat: null, place_lng: null }).success));
});

describe("photo upload request", () => {
  const ok = { scene_id: "6f1c1a52-6a43-4f0b-9a3e-1f6c2b1d9e10", content_type: "image/jpeg", size: 2_000_000, small_size: 300_000 };
  it("accepts a normal JPEG", () => assert.ok(uploadRequestSchema.safeParse(ok).success));
  it("refuses files over 10 MB", () => assert.equal(uploadRequestSchema.safeParse({ ...ok, size: PHOTO_MAX_BYTES + 1 }).success, false));
  it("needs the small copy's size too, at most 2 MB (each upload link is locked to its size)", () => {
    assert.equal(uploadRequestSchema.safeParse({ ...ok, small_size: undefined }).success, false);
    assert.equal(uploadRequestSchema.safeParse({ ...ok, small_size: 2 * 1024 * 1024 + 1 }).success, false);
  });
  it("refuses non-images", () => assert.equal(uploadRequestSchema.safeParse({ ...ok, content_type: "image/svg+xml" }).success, false));
  it("refuses a scene id that isn't a UUID", () => assert.equal(uploadRequestSchema.safeParse({ ...ok, scene_id: "../other-user" }).success, false));
});

describe("ready-made scripts (the fallback when AI is off)", () => {
  for (const style of STORY_STYLES) {
    it(`${style}: every scene count gives that many complete scenes`, () => {
      for (let n = SCENE_MIN; n <= SCENE_MAX; n++) {
        const scenes = templateScenes(style, n);
        assert.equal(scenes.length, n);
        scenes.forEach((s, i) => {
          assert.equal(s.order_index, i);
          for (const field of [s.scene_title, s.story_beat, s.pose, s.angle, s.dialogue]) assert.ok(field && field.length > 0);
        });
        assert.equal(new Set(scenes.map((s) => s.scene_title)).size, n, "no repeated scenes");
      }
    });
  }
  it("every style has beats for up to 10 scenes, and every story idea has its own opening and ending", async () => {
    const { CONCEPTS } = await import("@/lib/story-options");
    for (const style of STORY_STYLES) {
      assert.equal(templateScenes(style, 10).length, 10);
      const classic = templateScenes(style, 5);
      for (const c of CONCEPTS[style].slice(1)) {
        const s = templateScenes(style, 5, undefined, { concept: c.id });
        assert.notEqual(s[0]!.story_beat, classic[0]!.story_beat, `${style}:${c.id} opening`);
        assert.notEqual(s[4]!.story_beat, classic[4]!.story_beat, `${style}:${c.id} ending`);
        assert.equal(s[2]!.story_beat, classic[2]!.story_beat, "the middle stays the same");
      }
    }
  });
  it("puts real places into directions and an occasion line at the end", () => {
    const s = templateScenes("mystery", 8, ["A", "B", "C", "D", "E", "F", "Hidimba Temple", "H"], { occasion: "Birthday" });
    assert.match(s[6]!.pose, /Hidimba Temple/);
    assert.doesNotMatch(s[6]!.pose, /the landmark/i);
    assert.equal(s[7]!.dialogue, "Best birthday yet.");
    assert.match(templateScenes("mystery", 8)[6]!.pose, /the landmark/, "no place: wording unchanged");
  });
  it("uses real landmark names when given, numbered spots when not", () => {
    assert.equal(templateScenes("heist", 4, ["Gion"])[0]!.landmark_name, "Gion");
    assert.equal(templateScenes("heist", 4, ["Gion"])[1]!.landmark_name, "Spot 2");
  });
});

describe("storybook layout", () => {
  it("splits scenes into three acts", () => {
    assert.deepEqual(actStarts(6), [0, 2, 4]);
    assert.deepEqual(actStarts(SCENE_MIN).length, 3);
  });
  it("map pins all land inside the picture", () => {
    const kyoto: [number, number][] = [[135.785, 34.9949], [135.7811, 34.9965], [135.7792, 34.9986], [135.7785, 35.0037], [135.774, 35.0035], [135.7706, 35.0047]];
    const fit = fitMap(kyoto, 560, 460);
    assert.equal(fit.pins.length, kyoto.length);
    for (const p of fit.pins) {
      assert.ok(p.left > 0 && p.left < 100 && p.top > 0 && p.top < 100, JSON.stringify(p));
    }
    assert.ok(fit.zoom >= 3 && fit.zoom <= 16);
  });
  it("a single stop still gives a sensible map", () => {
    const fit = fitMap([[72.8347, 18.922]]);
    assert.deepEqual(fit.pins, [{ left: 50, top: 50 }]);
    assert.equal(fit.zoom, 16);
  });
});

describe("AI rest switch (fallbacks at once while the AI service is down)", () => {
  it("rests after 3 service failures in 3 minutes, not for bad answers; recovers after quiet or a success", async () => {
    const { aiResting, isServiceFailure, noteAiFailure, noteAiSuccess } = await import("@/lib/ai-health");
    noteAiSuccess();
    const t = 1_000_000;
    assert.equal(isServiceFailure(new Error("duplicate picks")), false);
    assert.equal(isServiceFailure(Object.assign(new Error("x"), { statusCode: 503 })), true);
    assert.equal(isServiceFailure(Object.assign(new Error("x"), { statusCode: 400 })), false);
    assert.equal(isServiceFailure(Object.assign(new Error("The operation timed out"), { name: "TimeoutError" })), true);
    assert.equal(isServiceFailure(new Error("wrapped", { cause: new Error("fetch failed") })), true);
    for (let i = 0; i < 5; i++) noteAiFailure(new Error("duplicate picks"), t);
    assert.equal(aiResting(t), false, "bad answers don't count");
    noteAiFailure(Object.assign(new Error("x"), { statusCode: 500 }), t);
    noteAiFailure(Object.assign(new Error("x"), { statusCode: 429 }), t + 1000);
    assert.equal(aiResting(t + 2000), false);
    noteAiFailure(Object.assign(new Error("x"), { statusCode: 502 }), t + 2000);
    assert.equal(aiResting(t + 3000), true);
    assert.equal(aiResting(t + 4 * 60_000), false, "3 quiet minutes");
    noteAiFailure(Object.assign(new Error("x"), { statusCode: 500 }), t);
    noteAiFailure(Object.assign(new Error("x"), { statusCode: 500 }), t);
    noteAiFailure(Object.assign(new Error("x"), { statusCode: 500 }), t);
    noteAiSuccess();
    assert.equal(aiResting(t), false, "a success clears it");
  });
});
