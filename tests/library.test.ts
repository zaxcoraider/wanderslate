import assert from "node:assert/strict";
import { test } from "node:test";
import { anniversaries, byMonth, continueTrip, filterTrips, nextStep, stageOf, travelStats, yearRecaps, type LibraryTrip } from "../src/lib/library";

const trip = (o: Partial<LibraryTrip>): LibraryTrip => ({
  id: o.id ?? Math.random().toString(36),
  title: "A trip",
  place: "Kyoto",
  country: "Japan",
  position: [135.77, 35],
  style: "mystery",
  status: "assembled",
  scenes: 6,
  shot: 6,
  favorite: false,
  cover: null,
  createdAt: "2026-12-01T10:00:00Z",
  updatedAt: "2026-12-01T10:00:00Z",
  ...o,
});

test("stages and next steps follow the trip's progress", () => {
  assert.equal(stageOf(trip({ status: "draft" })), "planning");
  assert.equal(stageOf(trip({ status: "shooting" })), "shooting");
  assert.equal(stageOf(trip({})), "finished");
  assert.equal(nextStep(trip({ status: "shooting", shot: 2 })), "Shoot scene 3 of 6");
  assert.equal(nextStep(trip({ status: "shooting", shot: 6 })), "Make the storybook");
  assert.match(nextStep(trip({ status: "draft" })), /script/);
  assert.equal(nextStep(trip({ status: "draft", walkSaved: true })), "Finish planning your walk");
});

test("continue picks the most recently touched unfinished trip", () => {
  const a = trip({ id: "a", status: "shooting", updatedAt: "2026-12-02T00:00:00Z" });
  const b = trip({ id: "b", status: "draft", updatedAt: "2026-12-05T00:00:00Z" });
  const c = trip({ id: "c", updatedAt: "2026-12-09T00:00:00Z" });
  assert.equal(continueTrip([a, b, c])?.id, "b");
  assert.equal(continueTrip([c]), null);
});

test("search matches title, place, country and style, ignoring accents and case; favourites first", () => {
  const trips = [
    trip({ id: "rome", title: "Roman Holiday", place: "Rome", country: "Italy", style: "romance", createdAt: "2026-12-03T00:00:00Z" }),
    trip({ id: "hk", title: "The Hong Kong Quest", place: "Hong Kong SAR", country: "Hong Kong SAR", style: "adventure", status: "shooting" }),
    trip({ id: "cafe", title: "Café Crème", place: "Paris", country: "France", favorite: true, createdAt: "2026-11-01T00:00:00Z" }),
  ];
  assert.deepEqual(filterTrips(trips, { query: "cafe" }).map((t) => t.id), ["cafe"]);
  assert.deepEqual(filterTrips(trips, { query: "ITALY" }).map((t) => t.id), ["rome"]);
  assert.deepEqual(filterTrips(trips, { query: "adventure hong" }).map((t) => t.id), ["hk"]);
  assert.deepEqual(filterTrips(trips, {}).map((t) => t.id), ["cafe", "rome", "hk"]);
  assert.deepEqual(filterTrips(trips, { stage: "shooting" }).map((t) => t.id), ["hk"]);
  assert.deepEqual(filterTrips(trips, { stage: "favorites" }).map((t) => t.id), ["cafe"]);
});

test("stats count places, countries, scenes and kept photos", () => {
  const s = travelStats([
    trip({ place: "Kyoto", shot: 6 }),
    trip({ place: "kyoto", status: "shooting", shot: 2 }),
    trip({ place: "Rome", country: "Italy", status: "draft", shot: 0 }),
  ]);
  assert.deepEqual(s, { trips: 3, finished: 1, scenes: 12, photos: 8, places: 2, countries: 2, countryNames: ["Italy", "Japan"] });
});

test("months and year recaps", () => {
  const trips = [
    trip({ createdAt: "2026-12-20T00:00:00Z", place: "Leh", style: "adventure" }),
    trip({ createdAt: "2026-12-01T00:00:00Z", place: "Rome", style: "adventure" }),
    trip({ createdAt: "2025-06-01T00:00:00Z", place: "Paris" }),
    trip({ createdAt: "2026-12-10T00:00:00Z", place: "Rome", style: "romance" }),
  ];
  const months = byMonth(trips, "en-US");
  assert.deepEqual(months.map((m) => [m.label, m.trips.length]), [["December 2026", 3], ["June 2025", 1]]);
  const r = yearRecaps(trips);
  assert.deepEqual(r.map((y) => y.year), [2026, 2025]);
  assert.equal(r[0]!.favoriteStyle, "adventure");
  assert.equal(r[0]!.firstPlace, "Rome");
  assert.equal(yearRecaps([trip({ style: "heist" }), trip({ style: "romance" })])[0]!.favoriteStyle, null);
  assert.equal(r[0]!.lastPlace, "Leh");
});

test("anniversaries: finished trips started this week in an earlier year", () => {
  const now = new Date("2027-12-02T12:00:00Z");
  const list = anniversaries(
    [trip({ id: "y", createdAt: "2026-12-01T00:00:00Z" }), trip({ id: "n", createdAt: "2026-10-01T00:00:00Z" }), trip({ id: "d", createdAt: "2026-12-01T00:00:00Z", status: "draft" })],
    now,
  );
  assert.deepEqual(list.map((a) => [a.trip.id, a.years]), [["y", 1]]);
});

test("the account page shows the newest storybook, or the newest trip when none is finished", async () => {
  const { latestTrip, tripHref } = await import("../src/lib/library");
  type T = import("../src/lib/library").LibraryTrip;
  const t = (id: string, status: T["status"], updatedAt: string) => ({ id, status, updatedAt }) as T;
  assert.equal(latestTrip([]), null);
  assert.equal(latestTrip([t("a", "draft", "2026-12-01"), t("b", "shooting", "2026-12-05")])?.id, "b");
  assert.equal(latestTrip([t("a", "assembled", "2026-12-01"), t("b", "shooting", "2026-12-05"), t("c", "assembled", "2026-12-03")])?.id, "c");
  assert.equal(tripHref({ id: "c", status: "assembled" }), "/trips/c/view");
  assert.equal(tripHref({ id: "b", status: "shooting" }), "/trips/b");
});
