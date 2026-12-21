import { expect, test } from "@playwright/test";
import { appendFileSync, mkdirSync } from "node:fs";
import { watchPage } from "./guard";

// The whole maker flow in a real browser: a new visitor (guest pass, no sign-up) → new trip →
// ready-made script → upload a photo. It exercises the CSP for the Amplify backend (guest sign-in,
// inserts) and S3 (presigned upload + view). It creates a guest, so it runs on the local stack, or on
// preview with E2E_ALLOW_SIGNUP=1. Never on production. Its guests are listed in test-results/e2e-guests.txt.
// No AI calls (ready-made script, no director's note).
// Clean up afterwards: npm run e2e:cleanup  (preview: npm run e2e:cleanup -- --env preview)
const base = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const local = /localhost|127\.0\.0\.1/.test(base);
const allowed = local || (process.env.E2E_ALLOW_SIGNUP === "1" && /^https:\/\/preview-/.test(base));
test.skip(!allowed, "creates a guest: local stack, or preview with E2E_ALLOW_SIGNUP=1");

test("a new visitor starts a Kyoto trip, uploads a photo and extra shots, then deletes the trip, no sign-up", async ({ page }) => {
  test.setTimeout(120_000);
  const guard = watchPage(page);

  // Background art and notes would otherwise call paid models, even with a ready-made script.
  await page.route("**/api/diaries/*/art", (route) => route.fulfill({ json: { ok: true, done: true } }));
  await page.route("**/api/photos/*/note", (route) => route.fulfill({ json: { ok: true, verdict: null, note: "Review your photo." } }));
  await page.goto("/trips/new");
  await expect(page.getByRole("heading", { name: "Start a trip" })).toBeVisible({ timeout: 30_000 });
  const guest = await page.evaluate(() => JSON.parse(localStorage.getItem("wanderslate:guest") ?? "null")?.email as string | undefined);
  expect(guest).toMatch(/^guest-[0-9a-f-]{36}@guest\.wanderslate\.app$/);
  mkdirSync("test-results", { recursive: true });
  appendFileSync("test-results/e2e-guests.txt", `${guest}\n`);
  await page.getByRole("combobox").fill("Kyoto");
  await page.getByRole("option").first().click();
  // Four steps: where → who → style → ready.
  await page.getByRole("button", { name: "Next →" }).click();
  await page.getByRole("button", { name: "Next →" }).click();
  await page.getByRole("radio", { name: /^Mystery/ }).check({ force: true });
  await page.getByRole("button", { name: "Next →" }).click();
  await expect(page.getByText("Mystery in Kyoto")).toBeVisible();
  await page.getByRole("button", { name: "Create trip" }).click();

  await expect(page).toHaveURL(/\/trips\/[0-9a-f-]{36}$/);
  await page.getByRole("button", { name: "Use a ready-made script" }).click();
  // Ready-made scripts still walk real landmarks (Amazon Location), never "Spot 1, Spot 2…".
  await expect(page.getByRole("link", { name: /^(Shoot this scene|Review the take|Retake)$/ }).first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/^Spot \d+$/)).toHaveCount(0);
  await page
    .getByRole("link", { name: /^(Shoot this scene|Review the take|Retake)$/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/shoot\//);

  // Pose and framing guide before the first take: a labelled diagram and easier alternatives.
  const guide = page.getByRole("region", { name: "How to frame it" });
  await expect(guide.getByRole("img")).toHaveAttribute("aria-label", /phone/i);
  for (const mode of ["Camera-shy", "Seated", "Solo"]) {
    await guide.getByRole("button", { name: mode, exact: true }).click();
    await expect(guide.getByRole("button", { name: mode, exact: true })).toHaveAttribute("aria-pressed", "true");
  }
  // Scenery-only: nobody in the frame, and a banner says the director won't ask for a person (undoable).
  await guide.getByRole("button", { name: "Camera-shy", exact: true }).click();
  await guide.getByRole("button", { name: /^Scenery only/ }).click();
  await expect(page.getByText("Scenery-only shot: the director won't ask for a person.")).toBeVisible();
  await page.getByRole("button", { name: "Put people back" }).click();
  await expect(page.getByText("Scenery-only shot: the director won't ask for a person.")).toHaveCount(0);
  if (local) await page.screenshot({ path: "../screens/phase4/shoot-page.png", fullPage: true });

  // Shooting mode: the pose drawing beside short lines, a big shutter button, and a way out.
  await page.getByRole("button", { name: /^🎬 Shooting mode/ }).click();
  const shooting = page.getByRole("dialog", { name: /^Shooting mode/ });
  await expect(shooting.getByRole("button", { name: /Take photo/ })).toBeVisible();
  await expect(shooting.getByText("POSE", { exact: true })).toBeVisible();
  if (local) await page.screenshot({ path: `../screens/phase5/shooting-mode-${test.info().project.name}.png` });
  await shooting.getByRole("button", { name: "✕ Exit" }).click();
  await expect(shooting).toHaveCount(0);

  await page.locator('input[type="file"][accept^="image/jpeg"]').setInputFiles("e2e/fixtures/photo.jpg");
  await expect(page.getByRole("button", { name: "Use this take" })).toBeVisible({ timeout: 30_000 });
  const shot = page.locator('img[src*="amazonaws.com"]').first();
  await expect(shot).toBeVisible();
  // Wait for the signed S3 image to finish loading before checking it really decoded.
  await expect.poll(() => shot.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth), { timeout: 15_000 }).toBeGreaterThan(0);
  const photoUrl = await shot.getAttribute("src");

  // Extra shots: open once the take is kept; several at once; removable; never replace the main take.
  await expect(page.getByRole("heading", { name: "Extra shots" })).toHaveCount(0);
  await page.getByRole("button", { name: "Use this take" }).click();
  await expect(page.getByText("✓ In the can.")).toBeVisible({ timeout: 15_000 });
  const fixture = "e2e/fixtures/photo.jpg";
  await page.locator('input[type="file"][multiple]').setInputFiles([fixture, fixture, fixture]);
  const extras = page.getByRole("img", { name: /^Extra shot \d$/ });
  await expect(extras).toHaveCount(3, { timeout: 60_000 });
  await expect(page.getByText("3 of 4")).toBeVisible();
  const extraUrl = await extras.first().getAttribute("src");
  await page.getByRole("button", { name: "Remove extra shot 2" }).click();
  await expect(extras).toHaveCount(2, { timeout: 15_000 });
  await page.reload();
  await expect(page.getByRole("img", { name: /^Extra shot \d$/ })).toHaveCount(2, { timeout: 30_000 });
  expect(await page.locator('img[src*="amazonaws.com"]').first().getAttribute("alt")).not.toMatch(/^Extra shot/);
  await expect(page.getByText("✓ In the can.")).toBeVisible();

  // A new upload must not replace a kept take without the owner's approval.
  await page.locator('input[type="file"][accept^="image/jpeg"]').setInputFiles(fixture);
  await expect(page.getByText(/This retake is private/)).toBeVisible({ timeout: 30000 });
  await page.reload();
  await expect(page.getByRole("button", { name: /Take 1.*Kept/ })).toBeVisible();
  await page.getByRole("button", { name: "Use this take" }).click();
  await expect(page.getByRole("button", { name: /Take 2.*Kept/ })).toBeVisible();
  await page.getByRole("button", { name: /Use take 1/ }).click();
  await expect(page.getByRole("button", { name: /Take 1.*Kept/ })).toBeVisible();

  // Compare takes: advice only. The pick is shown with its reason, and keeping it is the owner's tap.
  await page.route("**/api/scenes/*/compare", async (route) => {
    const take2 = await page.getByRole("img", { name: "Take 2" }).evaluate((img) => img.closest("button")?.getAttribute("data-photo"));
    await route.fulfill({ json: { ok: true, best: { number: 2, photoId: take2 }, why: "Take 2 keeps the gate fully in frame." } });
  });
  await page.getByRole("button", { name: "Ask the director to compare takes" }).click();
  await expect(page.getByText("The director's pick: take 2")).toBeVisible();
  await expect(page.getByText("Take 2 keeps the gate fully in frame.")).toBeVisible();
  await expect(page.getByRole("button", { name: /Take 1.*Kept/ })).toBeVisible(); // nothing changed by itself
  await page.getByRole("button", { name: "Use take 2", exact: true }).click();
  await expect(page.getByRole("button", { name: /Take 2.*Kept/ })).toBeVisible();

  // Two takes side by side, each with its own choice.
  await page.getByRole("button", { name: "Compare two side by side" }).click();
  await expect(page.getByLabel("Left take")).toBeVisible();
  await expect(page.getByLabel("Right take")).toBeVisible();
  await expect(page.getByRole("button", { name: "View take 1 full screen" })).toBeVisible();
  await page.getByRole("button", { name: "Show all takes" }).click();

  // Every scene has walking directions to its landmark.
  await page.goto(page.url().replace(/\/shoot\/.*/, ""));
  await expect(page.getByRole("link", { name: /^Walking directions to / }).first()).toHaveAttribute("href", /google\.com\/maps\/dir/);

  // Deleting the trip removes its photos from S3 too.
  await page.getByRole("button", { name: "Delete this trip" }).click();
  await page.getByRole("button", { name: "Delete for good" }).click();
  await expect(page).toHaveURL(/\/trips$/);
  expect([403, 404]).toContain((await page.request.get(photoUrl!)).status());
  expect([403, 404]).toContain((await page.request.get(extraUrl!)).status());
  guard.check();
});
