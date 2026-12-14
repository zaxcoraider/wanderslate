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

test("a new visitor starts a Kyoto trip, uploads a photo, then deletes the trip, no sign-up", async ({ page }) => {
  test.setTimeout(120_000);
  const guard = watchPage(page);

  await page.goto("/trips/new");
  await expect(page.getByRole("heading", { name: "Start a trip" })).toBeVisible({ timeout: 30_000 });
  const guest = await page.evaluate(() => JSON.parse(localStorage.getItem("wanderslate:guest") ?? "null")?.email as string | undefined);
  expect(guest).toMatch(/^guest-[0-9a-f-]{36}@guest\.wanderslate\.app$/);
  mkdirSync("test-results", { recursive: true });
  appendFileSync("test-results/e2e-guests.txt", `${guest}\n`);
  await page.getByRole("combobox").fill("Kyoto");
  await page.getByRole("option").first().click();
  await page.getByText("Mystery", { exact: true }).click();
  await page.getByRole("button", { name: "Create trip" }).click();

  await expect(page).toHaveURL(/\/trips\/[0-9a-f-]{36}$/);
  await page.getByRole("button", { name: "Use a ready-made script" }).click();
  // Ready-made scripts still walk real landmarks (Amazon Location), never "Spot 1, Spot 2…".
  await expect(page.getByRole("link", { name: /shoot|take|scene/i }).first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/^Spot \d+$/)).toHaveCount(0);
  await page.getByRole("link", { name: /shoot|take|scene/i }).first().click();
  await expect(page).toHaveURL(/\/shoot\//);

  await page.locator('input[type="file"][accept^="image/jpeg"]').setInputFiles("e2e/fixtures/photo.jpg");
  await expect(page.getByRole("button", { name: "Use this take" })).toBeVisible({ timeout: 30_000 });
  const shot = page.locator('img[src*="amazonaws.com"]').first();
  await expect(shot).toBeVisible();
  expect(await shot.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  const photoUrl = await shot.getAttribute("src");

  // Every scene has walking directions to its landmark.
  await page.goto(page.url().replace(/\/shoot\/.*/, ""));
  await expect(page.getByRole("link", { name: /^Walking directions to / }).first()).toHaveAttribute("href", /google\.com\/maps\/dir/);

  // Deleting the trip removes its photos from S3 too.
  await page.getByRole("button", { name: "Delete this trip" }).click();
  await page.getByRole("button", { name: "Delete for good" }).click();
  await expect(page).toHaveURL(/\/trips$/);
  expect([403, 404]).toContain((await page.request.get(photoUrl!)).status());
  guard.check();
});
