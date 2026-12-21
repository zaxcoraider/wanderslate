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
  legs,
  withoutStop,
  type Stop,
} from "../src/lib/planner";
import { routeUrl } from "../src/lib/maps";
import { otherTimeZone, sunTimes } from "../src/lib/sun";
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

test("pinned start and end stay in place while the stops between get shorter", () => {
  const zigzag = [places[2]!, places[0]!, places[3]!, places[1]!, places[4]!];
  const start = shorterWalk(zigzag, { start: true });
  assert.equal(start[0], places[2]);
  assert.ok(estimate(start).metres <= estimate(zigzag).metres);
  const both = shorterWalk(zigzag, { start: true, end: true });
  assert.equal(both[0], places[2]);
  assert.equal(both.at(-1), places[4]);
  assert.deepEqual(new Set(both), new Set(zigzag));
  const end = shorterWalk([places[4]!, places[0]!, places[2]!, places[1]!], { end: true });
  assert.equal(end.at(-1), places[1]);
});
test("legs add up to the estimate, and a removed stop is swapped for an unused nearby one", () => {
  const route = [places[0]!, places[1]!, places[2]!, places[3]!];
  const parts = legs(route);
  assert.equal(parts.length, 3);
  assert.ok(Math.abs(parts.reduce((s, l) => s + l.metres, 0) - estimate(route).metres) < 1e-6);
  const next = withoutStop(places, route, 1, new Set(["4"]))!;
  assert.equal(next.length, 4);
  assert.ok(!next.includes(places[1]!));
  assert.ok(!next.some((p) => p.id === "4"));
  assert.equal(new Set(next.map((p) => p.id)).size, 4);
  assert.equal(withoutStop(route, route, 0, new Set()), null);
  assert.ok(!recommend(places, 4, DEFAULT_PLAN, new Set(["0", "1"])).some((p) => p.id === "0" || p.id === "1"));
});
test("the whole-route link lists every stop in order", () => {
  const url = routeUrl([places[0]!, places[1]!, places[2]!])!;
  assert.match(url, /origin=22%2C114&destination=22%2C114\.002&waypoints=22%2C114\.001$/);
  assert.equal(routeUrl([]), null);
});
test("sunrise and sunset match known times", () => {
  // Hong Kong, 20 Dec 2026: sunrise about 07:00, sunset about 17:46 (UTC+8).
  const hk = sunTimes(new Date(Date.UTC(2026, 11, 20, 4)), 22.3, 114.17)!;
  const hkt = (d: Date) => ((d.getUTCHours() + 8) % 24) * 60 + d.getUTCMinutes();
  assert.ok(Math.abs(hkt(hk.sunrise) - (7 * 60 + 0)) <= 6, "sunrise " + hk.sunrise.toISOString());
  assert.ok(Math.abs(hkt(hk.sunset) - (17 * 60 + 46)) <= 6, "sunset " + hk.sunset.toISOString());
  assert.equal(sunTimes(new Date(Date.UTC(2026, 11, 20)), 78, 15), null); // polar night
  assert.equal(otherTimeZone(new Date(), 0) === otherTimeZone(new Date(), 0), true);
});

test("breaks land about every 75 minutes of walking and shooting, never after the last stop", async () => {
  const { breakAfter } = await import("../src/lib/planner");
  assert.deepEqual(breakAfter([5, 5, 5]), []); // 45 min in total: no break
  assert.deepEqual(breakAfter([20, 20, 20, 20, 20, 20]), [2, 5].filter((i) => i < 6));
  assert.deepEqual(breakAfter([70]), [0]); // 10 min shooting + 70 min walk
});

test("map pins on top of each other are spread apart and stay inside the map", async () => {
  const { spreadPins } = await import("../src/lib/map-fit");
  const out = spreadPins([{ left: 50, top: 50 }, { left: 50.5, top: 50 }, { left: 50, top: 50.4 }, { left: 99, top: 99 }], 400, 150, 36);
  for (let i = 0; i < out.length; i++)
    for (let j = i + 1; j < out.length; j++) {
      const d = Math.hypot(((out[i]!.left - out[j]!.left) / 100) * 400, ((out[i]!.top - out[j]!.top) / 100) * 150);
      assert.ok(d >= 35.9, `pins ${i} and ${j} are ${d.toFixed(1)} apart`);
    }
  for (const p of out) assert.ok(p.left >= 0 && p.left <= 100 && p.top >= 0 && p.top <= 100);
});

test("street lines: simplified to a cap keeping the ends; any point lands where fitMap put the stops", async () => {
  const { simplifyLine, placeOnMap, fitMap } = await import("../src/lib/map-fit");
  const wiggle = Array.from({ length: 500 }, (_, i) => [135.77 + i * 0.00002, 35 + Math.sin(i / 20) * 0.001] as [number, number]);
  const s = simplifyLine(wiggle, 120);
  assert.ok(s.length <= 120 && s.length > 10);
  assert.deepEqual(s[0], wiggle[0]);
  assert.deepEqual(s.at(-1), wiggle.at(-1));
  const short: [number, number][] = [[1, 1], [2, 2]];
  assert.equal(simplifyLine(short), short);
  const stops: [number, number][] = [[135.785, 34.9949], [135.781, 34.9985], [135.7786, 35.0037]];
  const fit = fitMap(stops, 400, 150);
  stops.forEach((p, i) => {
    const q = placeOnMap(fit, p, 400, 150);
    assert.ok(Math.abs(q.left - fit.pins[i]!.left) < 1e-6 && Math.abs(q.top - fit.pins[i]!.top) < 1e-6);
  });
});

test("multi-day: walks split into balanced days in order; limits are per day", async () => {
  const { splitDays, dayIndex, dayCount, preferenceSchema, DEFAULT_PLAN } = await import("../src/lib/planner");
  const at = (lng: number) => ({ id: String(lng), name: "x", address: "", position: [lng, 35] as [number, number] });
  // Six stops: two tight clusters far apart. Two days should split between the clusters.
  const stops = [at(135.7), at(135.701), at(135.702), at(135.8), at(135.801), at(135.802)];
  assert.deepEqual(splitDays(stops, 2), [0, 3]);
  assert.deepEqual(splitDays(stops, 1), [0]);
  assert.equal(splitDays(stops, 3).length, 3);
  assert.deepEqual(splitDays(stops.slice(0, 2), 3), [0, 1]);
  assert.deepEqual([0, 2, 3, 5].map((i) => dayIndex([0, 3], i)), [0, 0, 1, 1]);
  assert.equal(dayCount({ days: 3 }, 2), 2);
  assert.equal(dayCount(null, 6), 1);
  assert.ok(preferenceSchema.safeParse({ ...DEFAULT_PLAN, days: 2 }).success);
  assert.ok(preferenceSchema.safeParse(DEFAULT_PLAN).success, "old plans without days still read");
  assert.ok(!preferenceSchema.safeParse({ ...DEFAULT_PLAN, days: 5 }).success);
});

test("stand-in map points: 3+ places stacked on one spot are dropped, real neighbours kept", async () => {
  const { dropStacked } = await import("../src/lib/map-fit");
  const p = (name: string, lng: number, lat: number) => ({ name, position: [lng, lat] as [number, number] });
  const manali = [
    p("Naggar Castle", 77.18863, 32.23966),
    p("Beas River", 77.18863, 32.23968),
    p("Hidimba Temple", 77.18864, 32.23969),
    p("Arsh Bharati Vidya Mandir", 77.18897, 32.24076),
    p("Durga Temple", 77.18952, 32.24444),
    p("Devadi Dev Syali Mahadev Mandir", 77.18871, 32.24426),
    p("Devadi Dev Syali Mahadev Dharamshala", 77.18889, 32.24413),
  ];
  assert.deepEqual(dropStacked(manali).map((x) => x.name), [
    "Arsh Bharati Vidya Mandir",
    "Durga Temple",
    "Devadi Dev Syali Mahadev Mandir",
    "Devadi Dev Syali Mahadev Dharamshala",
  ]);
});
