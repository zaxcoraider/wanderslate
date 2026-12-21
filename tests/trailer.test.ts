import { test } from "node:test";
import assert from "node:assert/strict";
import { castLines, pickVideoType, planTrailer, shotAt, spread, TRAILER_LENGTHS } from "../src/lib/trailer";
import type { Book, BookPage } from "../src/lib/book";

const scene = (n: number, photo: boolean): BookPage => ({
  kind: "scene",
  layout: "framed",
  scene: n,
  landmark: "Stop " + n,
  title: "Title " + n,
  caption: "c",
  dialogue: n === 1 ? "Who sent this?" : null,
  photo: photo ? { url: `https://x/${n}.jpg`, width: 800, height: 600 } : null,
});
const book = (pages: BookPage[], extra: Partial<Book> = {}): Book => ({
  title: "The Kyoto Job",
  style: "heist",
  place: "Kyoto",
  mapSrc: null,
  art: { cover: null, page: null },
  pages: [
    { kind: "cover", title: "The Kyoto Job", quote: "A city of secrets.", place: "Kyoto", photo: null },
    { kind: "map", points: [[35, 135], [35.01, 135.01]], names: ["Stop 1", "Stop 2"] },
    ...pages,
    { kind: "end", line: "x", place: "Kyoto", scenes: pages.length },
  ],
  ...extra,
});

test("every length adds up exactly, in order, with title first and credits last", () => {
  const b = book(Array.from({ length: 8 }, (_, i) => scene(i + 1, true)), { cast: ["Detective", "Lookout"] });
  for (const len of TRAILER_LENGTHS) {
    const shots = planTrailer(b, len);
    assert.equal(shots[0]!.kind, "title");
    assert.equal(shots.at(-1)!.kind, "credits");
    const last = shots.at(-1)!;
    assert.ok(Math.abs(last.start + last.dur - len) < 0.01, `ends at ${len}`);
    shots.slice(1).forEach((s, i) => assert.ok(Math.abs(s.start - (shots[i]!.start + shots[i]!.dur)) < 0.02));
    assert.ok(shots.every((s) => s.dur > 0));
  }
  // 15 s heist: no cast or route card, quick cuts; 60 s: everything, all 8 scenes.
  assert.deepEqual([...new Set(planTrailer(b, 15).map((s) => s.kind))], ["title", "scene", "credits"]);
  const long = planTrailer(b, 60);
  assert.ok(long.some((s) => s.kind === "cast") && long.some((s) => s.kind === "route"));
  assert.equal(long.filter((s) => s.kind === "scene").length, 8);
});

test("scenes without photos are skipped; a book with no photos still makes a film", () => {
  const shots = planTrailer(book([scene(1, false), scene(2, true), scene(3, false)]), 30);
  assert.deepEqual(shots.filter((s) => s.kind === "scene").map((s) => s.kind === "scene" && s.scene), [2]);
  const none = planTrailer(book([scene(1, false)]), 15);
  assert.deepEqual(none.map((s) => s.kind), ["title", "credits"]);
  assert.equal(none.at(-1)!.start + none.at(-1)!.dur, 15);
});

test("the cast card shows roles, or names only with consent", () => {
  assert.deepEqual(castLines(book([], { cast: ["Detective", "Lookout", "Detective"] })), ["The Detective", "The Lookout"]);
  assert.deepEqual(castLines(book([])), ["You"]);
  const b = book([]);
  b.pages[b.pages.length - 1] = { kind: "end", line: "x", place: "Kyoto", scenes: 0, starring: "Mia and Joe" };
  assert.deepEqual(castLines(b), ["Mia and Joe"]);
});

test("helpers: spread keeps ends, shotAt clamps, video type prefers MP4", () => {
  assert.deepEqual(spread([1, 2, 3, 4, 5, 6, 7], 3), [1, 4, 7]);
  assert.deepEqual(spread([1, 2], 5), [1, 2]);
  const shots = planTrailer(book([scene(1, true)]), 15);
  assert.equal(shotAt(shots, 0).shot.kind, "title");
  assert.equal(shotAt(shots, 99).shot.kind, "credits");
  assert.equal(shotAt(shots, 99).p, 1);
  assert.deepEqual(pickVideoType((t) => t.startsWith("video/webm")), { mime: "video/webm;codecs=vp9,opus", ext: "webm" });
  assert.equal(pickVideoType((t) => t === "video/mp4")!.ext, "mp4");
  assert.equal(pickVideoType(() => false), null);
});

test("narration: whole sentences that fit their shot, at the shot's start", async () => {
  const { narrationLines, sayable } = await import("../src/lib/trailer");
  assert.equal(sayable("The tip arrived at dawn. Nobody knew who sent it.", 3), "The tip arrived at dawn.");
  assert.equal(sayable("Under the lanterns, the whole street held its breath and waited for the signal.", 2.5), "Under the lanterns.");
  assert.equal(sayable("Supercalifragilistic expialidocious words everywhere all at once forever", 1), null);
  const b = book(Array.from({ length: 4 }, (_, i) => scene(i + 1, true)));
  const shots = planTrailer(b, 30);
  const lines = narrationLines(shots, { 1: "A note waited under the door.", 2: "x".repeat(5) + " is it." });
  assert.equal(lines[0]!.text, "A city of secrets.");
  assert.ok(lines.some((l) => l.text === "A note waited under the door."));
  assert.equal(lines.at(-1)!.text, "The Kyoto Job.");
  for (const l of lines) assert.ok(shots.some((s) => Math.abs(s.start + 0.3 - l.start) < 0.01));
});
