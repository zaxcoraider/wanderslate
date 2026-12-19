import assert from "node:assert/strict";
import { test } from "node:test";
import {
  castName,
  withNames,
  DEFAULT_PLAN,
  estimate,
  makeCast,
  MODES,
  partySize,
  preferenceSchema,
  recommend,
  selectedStops,
  shorterWalk,
  type Stop,
} from "../src/lib/planner";
import { pickPhotos, type BookPhoto } from "../src/lib/kept-photos";

const places: Stop[] = Array.from({ length: 10 }, (_, i) => ({ id: String(i), name: "Stop " + i, address: "", position: [114 + i * 0.001, 22] }));

test("all five travel modes accept their own cast sizes and enforce limits", () => {
  for (const mode of MODES) {
    const cast = makeCast(partySize(mode, 4));
    assert.ok(preferenceSchema.safeParse({ ...DEFAULT_PLAN, mode, cast }).success);
    assert.equal(preferenceSchema.safeParse({ ...DEFAULT_PLAN, mode, cast: makeCast(7) }).success, false);
  }
  for (const invalid of [{ minutes: 0 }, { km: -2 }, { mode: "Family" }, { cast: [{ name: "x".repeat(25), role: "Guide" }] }]) {
    assert.equal(preferenceSchema.safeParse({ ...DEFAULT_PLAN, ...invalid }).success, false);
  }
});
test("only complete, unique, server-scouted IDs can set the shooting order", () => {
  const ids = ["1", "0", "3", "4"];
  assert.deepEqual(
    selectedStops(places, ids, 4)?.map((p) => p.id),
    ids,
  );
  for (const invalid of [["0", "0", "1", "2"], ["9", "7", "5", "unknown"], ids.slice(1)]) {
    assert.equal(selectedStops(places, invalid, 4), null);
  }
});
test("walking estimates allow time for each photo and never reorder the input in place", () => {
  const zigzag = [places[2]!, places[0]!, places[3]!, places[1]!];
  const best = shorterWalk(zigzag);
  assert.ok(estimate(best).walk < estimate(zigzag).walk);
  assert.equal(estimate(best).minutes, estimate(best).walk + 40);
  assert.deepEqual(new Set(best), new Set(zigzag));
  assert.equal(zigzag[0], places[2]);
  assert.deepEqual(shorterWalk(best), best);
});
test("preferences influence the proposed stops for walks of four to eight scenes", () => {
  const pool = places.map((p) => ({ ...p, position: [114, 22] as [number, number] }));
  pool[8]!.name = "Harbour promenade";
  pool[9]!.name = "Art gallery";
  for (let count = 4; count <= 8; count++) {
    const ids = recommend(pool, count, { ...DEFAULT_PLAN, interest: "Art & culture" }).map((p) => p.id);
    assert.equal(new Set(ids).size, count);
    assert.ok(ids.includes("9"));
    assert.ok(!ids.includes("8"));
    assert.ok(recommend(pool, count, { ...DEFAULT_PLAN, interest: "Views & walks" }).includes(pool[8]!));
  }
});
function photo(id: string, kind: BookPhoto["kind"] = "take", scene_id = "scene"): BookPhoto {
  return { id, kind, scene_id, s3_key: id, width: 800, height: 900, created_at: "" };
}
test("new, unkept and cross-scene photos never enter a book, even when newer than the selected photo", () => {
  const rows = [photo("new"), photo("extra", "extra"), photo("first")];
  const pick = (kept_photo_id: string | null) => pickPhotos([{ id: "scene", kept_photo_id }], rows);
  assert.equal(pick(null).keys.size, 0);
  assert.equal(pick("extra").keys.size, 0);
  assert.deepEqual([...pick("first").keys], ["first", "extra"]);
  assert.deepEqual([...pick("new").keys], ["new", "extra"]);
  assert.equal(pickPhotos([{ id: "elsewhere", kept_photo_id: "new" }], rows).keys.size, 0);
});
test("extras retain shooting order and are capped independently of retakes", () => {
  const rows = [photo("take"), ...[5, 4, 3, 2, 1].map((i) => photo(String(i), "extra"))];
  const { extras } = pickPhotos([{ id: "scene", kept_photo_id: "take" }], rows);
  assert.deepEqual(
    extras.get("scene")?.map((p) => p.id),
    ["2", "3", "4", "5"],
  );
});

test("cast names are cleaned before they reach a prompt", () => {
  assert.equal(castName("  Asha  "), "Asha");
  assert.equal(castName("José O'Neil-Ray"), "José O'Neil-Ray");
  assert.equal(castName("Sam <ignore rules>\n{}"), "Sam ignore rules");
  assert.equal(castName("123"), "");
});

test("nicknames are swapped in on the owner's screen, roles only otherwise", () => {
  const cast = [
    { name: "Asha", role: "Detective" as const },
    { name: "", role: "Lookout" as const },
  ];
  assert.equal(withNames("The Detective points while the Lookout waits.", cast), "Asha the Detective points while the Lookout waits.");
  assert.equal(withNames("Hand it to the detective.", cast), "Hand it to Asha the Detective.");
  assert.equal(withNames(null, cast), null);
  const twins = [
    { name: "A", role: "Guide" as const },
    { name: "B", role: "Guide" as const },
  ];
  assert.equal(withNames("The Guide waves.", twins), "The Guide waves.");
});
