import { expect, test } from "@playwright/test";
import { appendFileSync, mkdirSync } from "node:fs";

// Phase 5: storyboard film strip, next up, skip, scene-to-scene navigation, upload retry, full-screen viewer,
// next stop. No AI calls (ready-made script, mocked note). Creates a guest: local stack, or preview with
// E2E_ALLOW_SIGNUP=1. Clean up with npm run e2e:cleanup.
const base = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const local = /localhost|127\.0\.0\.1/.test(base);
test.skip(!local && !(process.env.E2E_ALLOW_SIGNUP === "1" && /^https:\/\/preview-/.test(base)), "creates a guest: local stack, or preview with E2E_ALLOW_SIGNUP=1");

test("walk: film strip, skip, scene navigation, retry, viewer, next stop", async ({ page }, info) => {
  test.setTimeout(150_000);
  const out = "../screens/phase5/" + (local ? "" : "preview-") + info.project.name;
  await page.route("**/api/diaries/*/art", (route) => route.fulfill({ json: { ok: true, done: true } }));
  await page.route("**/api/photos/*/note", (route) => route.fulfill({ json: { ok: true, verdict: "approve", note: "Nice framing." } }));
  await page.goto("/trips/new");
  await expect(page.getByRole("heading", { name: "Start a trip" })).toBeVisible({ timeout: 30_000 });
  const guest = await page.evaluate(() => JSON.parse(localStorage.getItem("wanderslate:guest") ?? "null")?.email as string | undefined);
  mkdirSync("test-results", { recursive: true });
  appendFileSync("test-results/e2e-guests.txt", `${guest}\n`);
  await page.getByRole("combobox").fill("Tsim Sha Tsui");
  await page.getByRole("option").first().click();
  await page.getByRole("button", { name: "Next →" }).click();
  await page.getByRole("button", { name: "Next →" }).click();
  await page.getByRole("radio", { name: /^Heist/ }).check({ force: true });
  await page.getByRole("button", { name: "Next →" }).click();
  await page.getByRole("button", { name: /^(Create trip|Review my walk →)$/ }).click();
  await page.getByRole("button", { name: "Use a ready-made script" }).last().click();

  // Storyboard: film strip with scene 1 as next up, walk lines between cards.
  const strip = page.getByRole("navigation", { name: "Scenes" });
  await expect(strip).toBeVisible({ timeout: 30_000 });
  await expect(strip.getByRole("link", { name: /^Scene 1, .*: next up$/ })).toBeVisible();
  await expect(page.getByText(/^Next up · scene 1$/)).toBeVisible();
  await expect(page.getByText(/scenes left · about \d+ min/)).toBeVisible();
  await expect(page.getByText(/^↓ ~[\d.]+ (m|km) · \d+ min walk$/).first()).toBeVisible();
  // Each stop shows a picture: a credited Wikimedia photo, or a street map with a pin.
  const pictures = page.getByRole("img", { name: /^(Photo of|Map of the streets around) / });
  await expect(pictures.first()).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => pictures.count(), { timeout: 30_000 }).toBeGreaterThanOrEqual(5);
  // Wait until every picture has really loaded (maps take a second or two the first time).
  await page.locator("img").evaluateAll((imgs) => imgs.forEach((i) => ((i as HTMLImageElement).loading = "eager")));
  await expect
    .poll(() => page.locator('nav[aria-label="Scenes"] img, figure img').evaluateAll((imgs) => imgs.every((i) => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0)), { timeout: 30_000 })
    .toBe(true);
  const credits = await page.getByText(/^Photo: .+ · /).allTextContents();
  console.log(`landmark photos: ${credits.length}, maps: ${(await pictures.count()) - credits.length}`);
  await page.getByRole("region", { name: "Shoot progress" }).screenshot({ path: out + "-strip.png" });
  await page.locator("#scene-2").screenshot({ path: out + "-card.png" });

  // Skip scene 1: scene 2 becomes next up; the skip survives a reload; unskip brings it back.
  await page.getByRole("button", { name: "Skip this scene" }).first().click();
  await expect(page.getByText(/^Next up · scene 2$/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/^Next up · scene 2$/)).toBeVisible({ timeout: 30_000 });
  await expect(strip.getByRole("link", { name: /^Scene 1, .*: skipped$/ })).toBeVisible();
  await page.getByRole("button", { name: "Unskip" }).click();
  await expect(page.getByText(/^Next up · scene 1$/)).toBeVisible();

  // Shoot it → scene 1 of N; the arrows move between scenes.
  await page.getByRole("link", { name: "Shoot it" }).click();
  const nav = page.getByRole("navigation", { name: "Scenes" });
  await expect(nav.getByText(/^1 \/ \d+$/)).toBeVisible({ timeout: 30_000 });
  await nav.getByRole("button", { name: /^Next scene:/ }).click();
  await expect(nav.getByText(/^2 \/ \d+$/)).toBeVisible({ timeout: 30_000 });
  await nav.getByRole("button", { name: /^Previous scene:/ }).click();
  await expect(nav.getByText(/^1 \/ \d+$/)).toBeVisible({ timeout: 30_000 });

  // The upload drops twice in a row (the automatic retry fails too): the traveller is told, with a retry button.
  const drops = new Map<string, number>();
  await page.route(
    (url) => !url.pathname.startsWith("/api/") && url.origin !== new URL(base).origin,
    (route) => {
      const url = route.request().url().split("?")[0]!;
      const total = [...drops.values()].reduce((a, b) => a + b, 0);
      if (route.request().method() === "PUT" && !url.includes("-sm.") && total < 2) {
        drops.set(url, (drops.get(url) ?? 0) + 1);
        return route.abort("connectionreset");
      }
      return route.continue();
    },
  );
  await page.locator('input[type="file"][accept^="image/jpeg"]').setInputFiles("e2e/fixtures/photo.jpg");
  await expect(page.getByText("The upload didn't finish. Check your connection and try again.")).toBeVisible({ timeout: 30_000 });
  expect([...drops.values()]).toEqual([2]); // the same upload, tried twice
  // "Try again with the same photo" then works.
  await page.getByRole("button", { name: "Try again with the same photo" }).click();
  await expect(page.getByRole("button", { name: "Use this take" })).toBeVisible({ timeout: 30_000 });

  // Full-screen viewer opens from the take and closes with Escape.
  await page.getByRole("button", { name: "View this take full screen" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();

  // Keep it → a "Next stop" box points at scene 2 with a walk estimate.
  await page.getByRole("button", { name: "Use this take" }).click();
  const nextStop = page.getByRole("region", { name: "Next stop" });
  await expect(nextStop.getByRole("link", { name: "Go to scene 2 →" })).toBeVisible({ timeout: 30_000 });
  await expect(nextStop.getByText(/min on foot$/)).toBeVisible();
  await nextStop.screenshot({ path: out + "-next-stop.png" });

  // Back on the storyboard: the kept photo shows in the strip and on the card; scene 2 is next up.
  await page.getByRole("link", { name: "← Storyboard" }).click();
  await expect(page.getByText(/^Next up · scene 2$/)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("img", { name: "Your kept take for scene 1" })).toBeVisible({ timeout: 15_000 });
  await expect(strip.getByRole("link", { name: /^Scene 1, .*: kept$/ })).toBeVisible();
  await page.getByRole("region", { name: "Shoot progress" }).screenshot({ path: out + "-strip-kept.png" });
});
