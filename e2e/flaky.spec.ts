import { expect, test } from "@playwright/test";
import { appendFileSync, mkdirSync } from "node:fs";

// Phase 10.2: bad signal. The first photo confirm reaches the server but its answer is lost, and the first walk
// save hits a temporary server error. Both recover on their own, and the photo is recorded once, not twice.
const base = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const local = /localhost|127\.0\.0\.1/.test(base);
test.skip(!local && !(process.env.E2E_ALLOW_SIGNUP === "1" && /^https:\/\/preview-/.test(base)), "creates a guest: local stack, or preview with E2E_ALLOW_SIGNUP=1");

test("lost answers and temporary errors recover without duplicates", async ({ page }) => {
  test.setTimeout(150_000);
  await page.route("**/api/photos/*/note", (route) => route.fulfill({ json: { ok: true, verdict: "approve", note: "Nice framing." } }));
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
  await page.getByRole("radio", { name: /^Heist/ }).check({ force: true });
  await page.getByRole("button", { name: "Next →" }).click();
  await page.getByRole("button", { name: "Review my walk →" }).click();
  await expect(page.getByRole("heading", { name: "Review your walk" })).toBeVisible({ timeout: 30_000 });

  // Walk save: the first try gets a 503, the retry goes through.
  let walkTries = 0;
  await page.route("**/api/diaries/*/walk", async (route) => {
    walkTries++;
    if (walkTries === 1) return route.fulfill({ status: 503, json: { ok: false, message: "busy" } });
    return route.continue();
  });
  await page.getByRole("button", { name: "Save walk for later" }).click();
  await expect(page.getByText("Saved. Pick it up any time from")).toBeVisible({ timeout: 15_000 });
  expect(walkTries).toBe(2);

  await page.getByRole("button", { name: "Use a ready-made script" }).last().click();
  await expect(page.getByText(/^Next up · scene 1$/)).toBeVisible({ timeout: 30_000 });

  // Photo confirm: the server records the photo, but the phone never hears back. The retry must not add a second.
  let confirms = 0;
  await page.route("**/api/photos/confirm", async (route) => {
    confirms++;
    if (confirms === 1) {
      await route.fetch(); // reaches the server...
      return route.abort("connectionreset"); // ...but the answer is lost
    }
    return route.continue();
  });
  // And the photo's upload to storage drops once: the automatic retry carries it, no error shown.
  let putDrops = 0;
  await page.route(
    (url) => !url.pathname.startsWith("/api/") && url.origin !== new URL(base).origin,
    (route) => {
      if (route.request().method() === "PUT" && putDrops === 0) {
        putDrops++;
        return route.abort("connectionreset");
      }
      return route.continue();
    },
  );
  await page.getByRole("link", { name: /^(Shoot this scene|Review the take|Retake)$/ }).first().click();
  await page.waitForURL(/\/shoot\//);
  const sceneId = page.url().split("/shoot/")[1]!.split(/[?#]/)[0]!;
  await page.locator('input[type="file"][accept^="image/jpeg"]').setInputFiles("e2e/fixtures/photo.jpg");
  await page.getByRole("button", { name: "Use this take" }).click({ timeout: 30_000 });
  await expect(page.getByText("✓ In the can. This take goes in your storybook.")).toBeVisible({ timeout: 30_000 });
  expect(confirms).toBe(2);
  expect(putDrops).toBe(1);
  await expect(page.getByText("The upload didn't finish. Check your connection and try again.")).toHaveCount(0);
  const takes = await page.evaluate(async (id) => (await (await fetch(`/api/photos?scene_id=${id}`)).json()).takes as number, sceneId);
  expect(takes).toBe(1);
});
