import { test } from "node:test";
import assert from "node:assert/strict";
import { nextStart, pageCount, pageLabel, prevStart, readPlace, spreadPages, spreadStart } from "../src/lib/book-reading";

test("one page at a time", () => {
  assert.deepEqual(spreadPages(3, 10, false), [3]);
  assert.equal(nextStart(3, 10, false), 4);
  assert.equal(nextStart(9, 10, false), 9);
  assert.equal(prevStart(0, false), 0);
  assert.equal(pageCount(0, 10, false), "Page 1 of 10");
});

test("two pages: the cover alone, then pairs, the last page alone when odd", () => {
  assert.deepEqual(spreadPages(0, 10, true), [0]);
  assert.deepEqual(spreadPages(1, 10, true), [1, 2]);
  assert.deepEqual(spreadPages(9, 10, true), [9]);
  assert.deepEqual(spreadPages(7, 9, true), [7, 8]);
  assert.equal(nextStart(0, 10, true), 1);
  assert.equal(nextStart(1, 10, true), 3);
  assert.equal(nextStart(9, 10, true), 9);
  assert.equal(prevStart(3, true), 1);
  assert.equal(prevStart(1, true), 0);
  assert.equal(spreadStart(4, true), 3);
  assert.equal(spreadStart(3, true), 3);
  assert.equal(spreadStart(0, true), 0);
  assert.equal(pageCount(0, 10, true), "Page 1 of 10");
  assert.equal(pageCount(1, 10, true), "Pages 2–3 of 10");
});

test("labels and saved places", () => {
  assert.equal(pageLabel({ kind: "chapter", act: 2, heading: "The chase" }), "Part 2: The chase");
  assert.equal(pageLabel({ kind: "scene", layout: "framed", scene: 3, landmark: "Galata", title: "", caption: "", dialogue: null, photo: null }), "Scene 3 · Galata");
  assert.equal(readPlace("4", 10), 4);
  assert.equal(readPlace("12", 10), 0);
  assert.equal(readPlace(null, 10), 0);
  assert.equal(readPlace("x", 10), 0);
});

test("chapters and the route page get the stops' own paintings", async () => {
  const { illustrate } = await import("../src/lib/book");
  type Pg = import("../src/lib/book").PageContent<string>;
  const sc = (n: number, sticker: string | null): Pg => ({ kind: "scene", layout: "framed", scene: n, landmark: "L" + n, title: "t", caption: "c", dialogue: null, photo: null, sticker });
  const out = illustrate<string>([
    { kind: "map", points: [], names: ["L1", "L2", "L3"] },
    { kind: "chapter", act: 1, heading: "A" },
    sc(1, "s1"),
    sc(2, null),
    { kind: "chapter", act: 2, heading: "B" },
    sc(3, "s3"),
    { kind: "end", line: "x", place: "p", scenes: 3 },
  ]);
  assert.deepEqual((out[0] as { stickers?: unknown }).stickers, ["s1", null, "s3"]);
  assert.deepEqual((out[1] as { art?: unknown }).art, ["s1"]);
  assert.deepEqual((out[4] as { art?: unknown }).art, ["s3"]);
});

test("a part's opener names its stops and shows one photo, and the last part does not give the ending away", async () => {
  const { illustrate } = await import("../src/lib/book");
  type Pg = import("../src/lib/book").PageContent<string>;
  const sc = (n: number, photo: string | null): Pg => ({ kind: "scene", layout: "framed", scene: n, landmark: "L" + n, title: "t", caption: "c", dialogue: null, photo });
  const out = illustrate<string>([
    { kind: "chapter", act: 1, heading: "A" },
    sc(1, "p1"),
    sc(2, "p2"),
    { kind: "chapter", act: 2, heading: "B" },
    sc(3, null),
    sc(4, "p4"),
    sc(5, "p5"),
    { kind: "end", line: "Fin", place: "Paris", scenes: 5 },
  ]);
  const parts = out.flatMap((p) => (p.kind === "chapter" ? [p] : []));
  assert.deepEqual(parts.map((p) => p.photo), ["p2", "p4"]);
  assert.deepEqual(parts[1]!.stops?.map((s) => s.name), ["L3", "L4", "L5"]);
});
