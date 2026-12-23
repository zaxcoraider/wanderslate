import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { STORY_STYLES } from "../src/lib/schemas";

const css = readFileSync("src/app/films.css", "utf8");
const hook = readFileSync("src/lib/use-film.ts", "utf8");
const tokens = (film: string) => {
  const block = css.slice(css.indexOf(`html[data-film="${film}"] {`));
  return Object.fromEntries([...block.slice(0, block.indexOf("--film-back")).matchAll(/--color-(\w+): (#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]!]));
};
const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [light(a), light(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
};

// design.md: words need at least 4.5:1 on whatever they sit on, in every film (people read this in bright sun).
test("every film's words are readable on its surfaces", () => {
  for (const film of STORY_STYLES) {
    const t = tokens(film);
    for (const [word, on] of [["ink", "paper"], ["ink", "sheet"], ["slate", "paper"], ["slate", "sheet"], ["take", "paper"], ["take", "sheet"], ["onslab", "slab"], ["ontape", "tape"]] as const) {
      const c = contrast(t[word]!, t[on]!);
      assert.ok(c >= 4.5, `${film}: ${word} on ${on} is ${c.toFixed(2)}`);
    }
    assert.ok(hook.includes(`${film}: "${t.paper}"`), `${film}: FILM_PAPER matches films.css`);
  }
});
