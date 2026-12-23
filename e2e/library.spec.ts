import { expect, test, type Page } from "@playwright/test";
import { appendFileSync, mkdirSync } from "node:fs";

// Phase 8.1: My trips as a library. A finished storybook and an unfinished trip: shelf with covers, continue card,
// stats, search, stage filters, favourites (saved), calendar, travel map. Local stack (or preview with signup).
const base = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const local = /localhost|127\.0\.0\.1/.test(base);
test.skip(!local && !(process.env.E2E_ALLOW_SIGNUP === "1" && /^https:\/\/preview-/.test(base)), "creates a guest: local stack, or preview with E2E_ALLOW_SIGNUP=1");

async function newTrip(page: Page, place: string, style: RegExp) {
  await page.goto("/trips/new");
  await expect(page.getByRole("heading", { name: "Start a trip" })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("combobox").fill(place);
  await page.getByRole("option").first().click();
  await page.getByRole("button", { name: "Next →" }).click();
  await page.getByRole("button", { name: "Next →" }).click();
  await page.getByRole("radio", { name: style }).check({ force: true });
  await page.getByRole("button", { name: "Next →" }).click();
  await page.getByRole("button", { name: /^(Create trip|Review my walk →)$/ }).click();
  await page.getByRole("button", { name: "Use a ready-made script" }).last().click();
  await expect(page.getByText(/^Next up · scene 1$/)).toBeVisible({ timeout: 30_000 });
}

async function shootAndKeep(page: Page, n: number) {
  await page.getByRole("link", { name: /^(Shoot this scene|Review the take|Retake)$/ }).nth(n - 1).click();
  await page.locator('input[type="file"][accept^="image/jpeg"]').setInputFiles("e2e/fixtures/photo.jpg");
  await page.getByRole("button", { name: "Use this take" }).click({ timeout: 30_000 });
  await expect(page.getByText("✓ In the can. This take goes in your storybook.")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("link", { name: "← Storyboard" }).click();
}

test("my trips: shelf, continue, stats, search, filters, favourites, calendar, map", async ({ page }, info) => {
  test.setTimeout(240_000);
  const out = "../screens/phase8/" + (local ? "" : "preview-") + info.project.name;
  await page.route("**/api/diaries/*/art", (route) => route.fulfill({ json: { ok: true, done: true } }));
  await page.route("**/api/photos/*/note", (route) => route.fulfill({ json: { ok: true, verdict: "approve", note: "Nice framing." } }));

  // A finished storybook in Tsim Sha Tsui...
  await newTrip(page, "Tsim Sha Tsui", /^Heist/);
  const guest = await page.evaluate(() => JSON.parse(localStorage.getItem("wanderslate:guest") ?? "null")?.email as string | undefined);
  mkdirSync("test-results", { recursive: true });
  appendFileSync("test-results/e2e-guests.txt", `${guest}\n`);
  await shootAndKeep(page, 1);
  await page.getByRole("link", { name: "Open the storybook" }).last().click();
  await page.getByRole("button", { name: "Make the storybook" }).click();
  await expect(page.getByText(/^Page 1 of \d+$/)).toBeVisible({ timeout: 90_000 });
  // ...and an unfinished one in Rome with one scene shot.
  await newTrip(page, "Rome", /^Romance/);
  await shootAndKeep(page, 1);

  await page.goto("/trips");
  await expect(page.getByRole("heading", { name: "My trips" })).toBeVisible();
  const cont = page.getByRole("region", { name: "Continue where you left off" });
  await expect(cont.getByRole("link", { name: /^Shoot scene 2 of \d+ →$/ })).toBeVisible({ timeout: 30_000 });
  await expect(cont.getByText(/^1 of \d+ scenes shot$/)).toBeVisible();

  const stat = (label: string) => page.locator("dl > div").filter({ has: page.getByText(label, { exact: true }) }).locator("dd");
  await expect(stat("Trips")).toHaveText("2");
  await expect(stat("Storybooks")).toHaveText("1");
  await expect(stat("Places")).toHaveText("2");
  await expect(stat("Countries")).toHaveText("2");
  await expect(stat("Photos kept")).toHaveText("2");

  const shelf = page.getByRole("list", { name: "Your trips" });
  await expect(shelf.getByRole("listitem")).toHaveCount(2);
  // Covers are the kept photos (signed links), not the style art.
  await expect(shelf.locator("img").first()).toHaveAttribute("src", /^https?:\/\//);
  await expect.poll(() => shelf.locator("img").evaluateAll((imgs) => imgs.every((i) => (i as HTMLImageElement).complete))).toBe(true);
  await page.screenshot({ path: out + "-shelf.png", fullPage: true });

  await page.getByRole("searchbox", { name: "Search trips" }).fill("italy");
  await expect(shelf.getByRole("listitem")).toHaveCount(1);
  await expect(shelf.getByRole("link", { name: /Rome\. Shooting/ })).toBeVisible();
  await page.getByRole("searchbox", { name: "Search trips" }).fill("");
  await page.getByRole("radio", { name: /^Finished/ }).click();
  await expect(shelf.getByRole("listitem")).toHaveCount(1);
  await expect(shelf.getByRole("link", { name: /Storybook$/ })).toBeVisible();

  // Star the storybook; it survives a reload and has its own filter.
  const saved = page.waitForResponse((r) => r.url().endsWith("/favorite") && r.request().method() === "POST");
  await shelf.getByRole("button", { name: /^Add to favourites: / }).click();
  expect((await saved).status()).toBe(200);
  await expect(shelf.getByRole("button", { name: /^Remove from favourites: / })).toBeVisible();
  await page.reload();
  await page.getByRole("radio", { name: /^★ Favourites/ }).click();
  await expect(page.getByRole("list", { name: "Your trips" }).getByRole("listitem")).toHaveCount(1, { timeout: 30_000 });
  await page.getByRole("radio", { name: /^All/ }).click();

  await page.getByRole("radio", { name: "Calendar" }).click();
  await expect(page.getByRole("heading", { level: 2, name: new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" }) })).toBeVisible();
  await page.getByRole("radio", { name: "Map" }).click();
  await expect(page.getByRole("heading", { name: "2 places in 2 countries" })).toBeVisible();
  await expect(page.getByTestId("travel-globe")).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
  // A city label near the globe's edge must not widen the page: on a phone that shifts every tap.
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: /^Turn the globe to Rome/ }).click();
  await expect(page.getByRole("heading", { name: "Your year in film" })).toBeVisible();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: out + "-map.png", fullPage: true });
});
