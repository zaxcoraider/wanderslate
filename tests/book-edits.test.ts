import { test } from "node:test";
import assert from "node:assert/strict";
import { applyEdits, readEdits, tidyEdits } from "../src/lib/book-edits";
import type { PageContent } from "../src/lib/book";

type P = PageContent<string>;
const scene = (n: number, photo: string | null, layout: "framed" | "bubble" | "full" = "framed", dialogue: string | null = null): P => ({
  kind: "scene",
  layout,
  scene: n,
  landmark: "Stop " + n,
  title: "Title " + n,
  caption: "Caption " + n,
  dialogue,
  photo,
});
const book: P[] = [
  { kind: "cover", title: "Generated", quote: "q", place: "Paris", photo: "p1" },
  { kind: "chapter", act: 1, heading: "Act one" },
  scene(1, "p1"),
  scene(2, null, "bubble", "Hi"),
  { kind: "chapter", act: 2, heading: "Act two" },
  scene(3, null),
  { kind: "end", line: "Fin", place: "Paris", scenes: 3 },
];

test("no edits: the book is unchanged", () => {
  assert.deepEqual(applyEdits(book, {}), book);
});

test("title, cover photo, dedication, captions, memory and ending", () => {
  const out = applyEdits(
    book,
    { title: "Our Paris", coverScene: 3, dedication: "For Mum", ending: "Same time next year", scenes: { "1": { caption: "Mine", memory: "It rained" } } },
    (n) => "photo-of-" + n,
  );
  assert.deepEqual(out[0], { kind: "cover", title: "Our Paris", quote: "q", place: "Paris", photo: "photo-of-3" });
  assert.deepEqual(out[1], { kind: "dedication", text: "For Mum" });
  const s1 = out.find((p) => p.kind === "scene" && p.scene === 1);
  assert.equal(s1?.kind === "scene" && s1.caption, "Mine");
  assert.equal(s1?.kind === "scene" && s1.memory, "It rained");
  const end = out.at(-1);
  assert.equal(end?.kind === "end" && end.message, "Same time next year");
});

test("hiding scenes drops them, an empty chapter, and recounts the end", () => {
  const out = applyEdits(book, { hidden: [3] });
  assert.equal(out.filter((p) => p.kind === "chapter").length, 1);
  assert.equal(out.some((p) => p.kind === "scene" && p.scene === 3), false);
  const end = out.at(-1);
  assert.equal(end?.kind === "end" && end.scenes, 2);
  const noEmpty = applyEdits(book, { hideEmpty: true });
  assert.deepEqual(
    noEmpty.filter((p) => p.kind === "scene").map((p) => p.kind === "scene" && p.scene),
    [1],
  );
});

test("a bubble page without words becomes a framed page", () => {
  const bubble: P[] = [scene(1, "p", "bubble", null)];
  const out = applyEdits(bubble, {});
  assert.equal(out[0]?.kind === "scene" && out[0].layout, "framed");
});

test("reading and tidying edits", () => {
  assert.deepEqual(readEdits(null), {});
  assert.deepEqual(readEdits({ title: "x".repeat(81) }), {});
  assert.deepEqual(readEdits({ title: "  Trip  " }), { title: "Trip" });
  assert.deepEqual(tidyEdits({ title: "", hidden: [2, 2, 1], scenes: { "1": { caption: "", memory: "m" }, "2": { caption: "" } } }), {
    hidden: [1, 2],
    scenes: { "1": { memory: "m" } },
  });
});

test("page design: kept when chosen, classic is the default, unknown designs are refused", () => {
  assert.deepEqual(tidyEdits({ design: "comic" }), { design: "comic" });
  assert.deepEqual(tidyEdits({ design: "classic" }), {});
  assert.deepEqual(readEdits({ design: "neon" }), {});
});
