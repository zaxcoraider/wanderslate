import { expect, test } from "@playwright/test";
import { appendFileSync, mkdirSync } from "node:fs";

// Phase 3 screenshots of the walk planner. No AI calls: it stops before the script. It creates a guest,
// so it runs on the local stack, or on preview with E2E_ALLOW_SIGNUP=1. Never on production.
// Clean up afterwards: npm run e2e:cleanup  (preview: npm run e2e:cleanup -- --env preview)
const out = "../screens/phase3/";
const base = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const local = /localhost|127\.0\.0\.1/.test(base);
test.skip(!local && !(process.env.E2E_ALLOW_SIGNUP === "1" && /^https:\/\/preview-/.test(base)), "creates a guest: local stack, or preview with E2E_ALLOW_SIGNUP=1");

test("planner screenshots", async ({ page }, info) => {
  test.setTimeout(120_000);
  const tag = (local ? "" : "preview-") + info.project.name;
  await page.goto("/trips/new");
  await expect(page.getByRole("heading", { name: "Start a trip" })).toBeVisible({ timeout: 30_000 });
  const guest = await page.evaluate(() => JSON.parse(localStorage.getItem("wanderslate:guest") ?? "null")?.email as string | undefined);
  mkdirSync("test-results", { recursive: true });
  appendFileSync("test-results/e2e-guests.txt", `${guest}\n`);
  await page.getByRole("combobox").fill("Tsim Sha Tsui");
  await page.getByRole("option").first().click();
  await page.getByRole("button", { name: "Next →" }).click();
  await page.getByRole("button", { name: "Plan my walk" }).click();
  await page.getByRole("button", { name: "Next →" }).click();
  await page.getByRole("radio", { name: /^Mystery/ }).check({ force: true });
  await page.getByRole("button", { name: "Next →" }).click();
  await page.getByRole("button", { name: "Review my walk →" }).click();
  await expect(page.getByRole("heading", { name: "Review your walk" })).toBeVisible({ timeout: 30_000 });
  // The map draws the walk along real streets (Amazon Location, walking).
  await expect(page.getByTestId("street-path")).toBeAttached({ timeout: 20_000 });
  await expect(page.getByText("The map shows the walk on real streets.")).toBeVisible();
  // Opening hours show under stops that have them in the map data.
  await expect(page.getByText(/^🕘 /).first()).toBeVisible({ timeout: 20_000 });
  await page.screenshot({ path: out + tag + "-1-walk.png", fullPage: true });

  await page.getByRole("button", { name: /^Edit / }).nth(1).click();
  await page.getByRole("button", { name: "Finish here" }).click();
  await page.getByRole("button", { name: /^Edit / }).first().click();
  await page.screenshot({ path: out + tag + "-2-edit-stop.png", fullPage: true });
  await page.getByRole("button", { name: "Remove from walk" }).click();
  await expect(page.getByText(/^Removed /)).toBeVisible();

  await page.getByText("Add a landmark you want to visit").click();
  await page.getByLabel("Landmark name").fill("Clock Tower");
  await page.getByRole("button", { name: "Search" }).click();
  await page.locator("details", { hasText: "Add a landmark" }).getByRole("button", { name: /^(Add|Use) / }).first().click();
  await expect(page.getByText("Which stop should it replace?")).toBeVisible();
  await page.screenshot({ path: out + tag + "-3-add-landmark.png", fullPage: true });
  await page.getByRole("button", { name: /^Replace stop 2,/ }).click();
  await page.getByRole("button", { name: "Suggest a shorter walk" }).click();
  // Real walking times on streets (Amazon Location), or our estimate if that service is unavailable.
  await expect(page.getByText(/shortest walk on real streets|already the shortest walk|\(estimated\)|shortest estimated order/)).toBeVisible({ timeout: 20_000 });
  await page.screenshot({ path: out + tag + "-4-after.png", fullPage: true });

  // Weather advice for the walk (hidden only if the weather service is down).
  await expect(page.getByText(/Rain likely|Showers possible|Cloudy, soft light|Clear skies/)).toBeVisible({ timeout: 15_000 });

  // Tapping a map number opens that stop.
  await page.getByRole("button", { name: /^Stop 3: / }).click();
  await expect(page.getByRole("button", { name: /^Done editing / })).toBeVisible();
  await page.getByRole("button", { name: /^Done editing / }).click();

  // Drag the first stop down to third place.
  const rows = page.locator("li[data-stop]");
  const firstName = (await rows.nth(0).locator("span.title.block").innerText()).trim();
  const handle = rows.nth(0).getByTitle("Drag to reorder");
  const from = (await handle.boundingBox())!;
  const to = (await rows.nth(2).boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, to.y + to.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(rows.nth(2).locator("span.title.block")).toHaveText(firstName);
  await expect(page.getByText(`${firstName} moved to stop 3.`)).toBeVisible();
});
