import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanCode, cleanEmail, fileSafe, inFolders, isGuestEmail } from "../src/lib/account-rules";

test("emails are tidied; guests and typos are refused", () => {
  assert.equal(cleanEmail("  Mia@Example.com "), "mia@example.com");
  for (const bad of ["", "mia", "mia@", "mia@site", "a b@site.com", "guest-1@guest.wanderslate.app", `${"a".repeat(250)}@b.com`]) assert.equal(cleanEmail(bad), null, bad);
  assert.ok(isGuestEmail("guest-1@GUEST.wanderslate.app"));
  assert.ok(!isGuestEmail("guest.wanderslate.app@site.com"));
});

test("codes survive pasting with spaces", () => {
  assert.equal(cleanCode(" 123 456 "), "123456");
  assert.equal(cleanCode("12-34"), "1234");
});

test("photo folders: own and moved guests only, never a look-alike", () => {
  assert.ok(inFolders("photos/me/s/a.jpg", ["me"]));
  assert.ok(inFolders("photos/old/s/a.jpg", ["me", "old"]));
  assert.ok(!inFolders("photos/other/s/a.jpg", ["me", "old"]));
  assert.ok(!inFolders("photos/me2/s/a.jpg", ["me"]));
  assert.ok(!inFolders("photos//s/a.jpg", [""]));
});

test("zip folder names are safe", () => {
  assert.equal(fileSafe("../The Heist: Rome/etc"), "The Heist Romeetc");
  assert.equal(fileSafe("東京 night"), "東京 night");
  assert.equal(fileSafe("///"), "trip");
});
