import { expect, test } from "@playwright/test";
import { appendFileSync, mkdirSync } from "node:fs";

// Phase 3: a two-day walk (days split, per-day Maps links, storyboard days) and a walk saved for later that opens
// in a fresh tab and shows on My trips. No AI calls (ready-made script). Local stack, or preview with signup.
const base = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const local = /localhost|127\.0\.0\.1/.test(base);
test.skip(!local && !(process.env.E2E_ALLOW_SIGNUP === "1" && /^https:\/\/preview-/.test(base)), "creates a guest: local stack, or preview with E2E_ALLOW_SIGNUP=1");

test("multi-day walk, saved for later, picked up in a new tab", async ({ page, context }, info) => {
  test.setTimeout(150_000);
  const out = "../screens/phase3/" + (local ? "" : "preview-") + info.project.name;
  await page.goto("/trips/new");
  await expect(page.getByRole("heading", { name: "Start a trip" })).toBeVisible({ timeout: 30_000 });
  const guest = await page.evaluate(() => JSON.parse(localStorage.getItem("wanderslate:guest") ?? "null")?.email as string | undefined);
  mkdirSync("test-results", { recursive: true });
  appendFileSync("test-results/e2e-guests.txt", `${guest}\n`);
  await page.getByRole("combobox").fill("Tsim Sha Tsui");
  await page.getByRole("option").first().click();
  await page.getByRole("button", { name: "Next →" }).click();
  await page.getByRole("button", { name: "Plan my walk" }).click();
  await page.getByRole("radio", { name: "2 days" }).click();
  await expect(page.getByRole("radiogroup", { name: "Time available each day" })).toBeVisible();
  await expect(page.getByText(/^\d(–\d)? scenes a day: about \d+ min of photos a day, plus walking\./)).toBeVisible();
  await page.getByRole("button", { name: "Next →" }).click();
  await page.getByRole("radio", { name: /Adventure A map/ }).check({ force: true });
  await page.getByRole("button", { name: "Next →" }).click();
  await expect(page.getByText(/^2 days, up to \d+ min and \d+ km each day$/)).toBeVisible();
  await page.getByRole("button", { name: "Review my walk →" }).click();
  await expect(page.getByRole("heading", { name: "Review your walk" })).toBeVisible({ timeout: 30_000 });

  // Two days, each with its own heading and Maps link, and an end-of-day marker between them.
  await expect(page.getByText("Day 1", { exact: true })).toBeVisible();
  await expect(page.getByText("Day 2", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Day 1 in Maps ↗" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Day 2 in Maps ↗" })).toBeVisible();
  await expect(page.getByText("🌙 End of day 1.")).toBeVisible();

  // Change the order; it saves on its own. Then "Save walk for later".
  await page.getByRole("button", { name: /^Edit / }).first().click();
  await page.getByRole("button", { name: "↓ Later" }).click();
  await expect(page.getByTestId("walk-save")).toHaveText("✓ Walk saved to this trip.", { timeout: 15_000 });
  const order = await page.locator("ol li[data-stop] .title.block").allInnerTexts();
  await page.getByRole("button", { name: "Save walk for later" }).click();
  await expect(page.getByText("Saved. Pick it up any time from")).toBeVisible();
  await page.screenshot({ path: out + "-5-two-days.png", fullPage: true });
  const tripUrl = page.url();

  // A fresh tab (no copy in this tab's memory) opens the saved order from the trip.
  const fresh = await context.newPage();
  await fresh.goto(tripUrl);
  await expect(fresh.getByRole("heading", { name: "Review your walk" })).toBeVisible({ timeout: 30_000 });
  await expect(fresh.locator("ol li[data-stop] .title.block")).toHaveText(order);
  await expect(fresh.getByTestId("walk-save")).toHaveText("✓ Walk saved to this trip.");

  // My trips offers to pick it up.
  await fresh.goto("/trips");
  await expect(fresh.getByRole("region", { name: "Continue where you left off" }).getByRole("link", { name: "Finish planning your walk →" })).toBeVisible({ timeout: 30_000 });

  // The storyboard keeps the two days.
  await fresh.goto(tripUrl);
  await fresh.getByRole("button", { name: "Use a ready-made script" }).last().click();
  await expect(fresh.getByRole("heading", { name: /^Day 1/ })).toBeVisible({ timeout: 30_000 });
  await expect(fresh.getByRole("heading", { name: /^Day 2/ })).toBeVisible();
});
