import assert from "node:assert/strict";
import { test } from "node:test";
import { sameLine, titleSize } from "../src/lib/book";

test("a caption that repeats the spoken line is spotted, whatever its quotes and capitals", () => {
  assert.equal(sameLine("They’re out there.", "“they're out there”"), true);
  assert.equal(sameLine("So it begins...", "So it begins"), true);
  assert.equal(sameLine("東京の夜", "東京の夜。"), true);
  assert.equal(sameLine("The bell rang twice.", "So it begins..."), false);
  assert.equal(sameLine("", null), false);
});

test("big titles shrink so the longest word stays on one line", () => {
  assert.equal(titleSize("The end", "mystery", 11), "calc(11 * var(--u))");
  const size = Number(titleSize("End of transmission", "scifi", 11).match(/[\d.]+/)![0]);
  assert.ok(size < 7 && size > 5, String(size));
});
