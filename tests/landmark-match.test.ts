import { test } from "node:test";
import assert from "node:assert/strict";
import { isFreeLicence, isPhotoFile, namesMatch } from "../src/lib/landmark-match";

test("matches the same place, even with apostrophes and a district after a comma", () => {
  assert.equal(namesMatch("St Andrews Church", "St Andrew's Church, Kowloon"), true);
  assert.equal(namesMatch("Kowloon Union Church", "Kowloon Union Church"), true);
  assert.equal(namesMatch("Former KCR Clock Tower", "Clock Tower, Hong Kong"), true);
  assert.equal(namesMatch("Hong Kong Observatory", "Hong Kong Observatory"), true);
});

test("rejects neighbours, streets and whole districts", () => {
  assert.equal(namesMatch("Former KCR Clock Tower", "Hong Kong Cultural Centre"), false);
  assert.equal(namesMatch("Hong Kong Observatory", "Observatory Road"), false);
  assert.equal(namesMatch("Granville Square", "Granville Road"), false);
  assert.equal(namesMatch("Tsim Sha Tsui Fountain", "Tsim Sha Tsui"), false);
  assert.equal(namesMatch("Dreamer21 Tabletennis Museum", "K11 Art Mall"), false);
  assert.equal(namesMatch("The", "The"), false);
});

test("photos and licences", () => {
  assert.equal(isPhotoFile("Kowloon_Union_Church_201309.JPG"), true);
  assert.equal(isPhotoFile("Hkpol2.png"), false);
  assert.equal(isFreeLicence("CC BY-SA 4.0"), true);
  assert.equal(isFreeLicence("CC BY 3.0"), true);
  assert.equal(isFreeLicence("Public domain"), true);
  assert.equal(isFreeLicence("Fair use"), false);
});
