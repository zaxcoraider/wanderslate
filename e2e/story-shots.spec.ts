import { expect, test } from "@playwright/test";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";

// Phase 4.1: story idea, tone, intensity and occasion on the style step, then a REAL AI script (local only,
// about 2 model calls). Saves screenshots and the written beats to ../screens/phase4/ for review.
const base = process.env.E2E_BASE_URL ?? "http://localhost:3000";
test.skip(!/localhost|127\.0\.0\.1/.test(base) || process.env.E2E_AI !== "1", "local only, and only with E2E_AI=1 (it calls the model)");

test("story choices shape a real script", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "one run is enough");
  test.setTimeout(180_000);
  const out = "../screens/phase4/";
  await page.route("**/api/diaries/*/art", (route) => route.fulfill({ json: { ok: true, done: true } }));
  await page.goto("/trips/new");
  await expect(page.getByRole("heading", { name: "Start a trip" })).toBeVisible({ timeout: 30_000 });
  const guest = await page.evaluate(() => JSON.parse(localStorage.getItem("wanderslate:guest") ?? "null")?.email as string | undefined);
  mkdirSync("test-results", { recursive: true });
  appendFileSync("test-results/e2e-guests.txt", `${guest}\n`);
  await page.getByRole("combobox").fill("Tsim Sha Tsui");
  await page.getByRole("option").first().click();
  await page.getByRole("button", { name: "Next →" }).click();
  // A group of three must keep their roles: every card names the roles, never "the Traveller".
  await page.getByRole("button", { name: "Plan my walk" }).click();
  await page.getByRole("button", { name: "Friends", exact: true }).click();
  await page.getByRole("button", { name: "Next →" }).click();
  await page.getByRole("radio", { name: /^Sci-fi/ }).check({ force: true });
  await page.getByText("The time loop").click();
  await page.getByText("Tone, intensity and occasion").click();
  await page.getByRole("group", { name: "Tone" }).getByRole("button", { name: "Dramatic" }).click();
  await page.getByRole("group", { name: "Intensity" }).getByRole("button", { name: "Full" }).click();
  await page.getByRole("group", { name: "Special occasion" }).getByRole("button", { name: "Birthday" }).click();
  await page.screenshot({ path: out + "story-choices.png", fullPage: true });
  await page.getByRole("button", { name: "Next →" }).click();
  await expect(page.getByText("The time loop · Dramatic · Full · Birthday")).toBeVisible();
  await page.screenshot({ path: out + "story-ready.png", fullPage: true });
  await page.getByRole("button", { name: "Review my walk →" }).click();
  await page.getByRole("button", { name: "Write my script →" }).click();
  await expect(page.getByRole("link", { name: /^(Shoot this scene|Review the take|Retake)$/ }).first()).toBeVisible({ timeout: 120_000 });
  await page.screenshot({ path: out + "story-script.png", fullPage: true });
  const text = await page.locator("main").innerText();
  writeFileSync(out + "story-script.txt", text);
  expect(text).not.toMatch(/\bthe Traveller\b/i);
  expect(text).toMatch(/\bthe (Detective|Lookout|Witness)\b/);
});
