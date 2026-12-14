import { expect, test } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { watchPage } from "./guard";

// The whole maker flow in a real browser: sign up → new trip → ready-made script → upload a photo.
// It exercises the CSP for the Amplify backend (sign-in, inserts) and S3 (presigned upload + view).
// It creates a user, so it runs on the local stack, or on preview with E2E_ALLOW_SIGNUP=1. Never on production.
// No AI calls (ready-made script, no director's note).
// Clean up afterwards: npm run e2e:cleanup  (preview: npm run e2e:cleanup -- --env preview)
const base = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const local = /localhost|127\.0\.0\.1/.test(base);
const allowed = local || (process.env.E2E_ALLOW_SIGNUP === "1" && /^https:\/\/preview-/.test(base));
test.skip(!allowed, "creates a user: local stack, or preview with E2E_ALLOW_SIGNUP=1");

test("sign up, start a Kyoto trip, upload the first photo", async ({ page }, info) => {
  test.setTimeout(120_000);
  const guard = watchPage(page);
  const email = `e2e-${info.project.name}-${Date.now()}@example.com`;

  await page.goto("/signin?next=/trips/new");
  await page.getByRole("button", { name: "Create an account" }).click();
  await page.getByLabel("Your name").fill("E2E");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(randomBytes(12).toString("base64url"));
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByRole("heading", { name: "Start a trip" })).toBeVisible();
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
  guard.check();
});
