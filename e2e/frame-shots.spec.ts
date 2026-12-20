import { expect, test } from "@playwright/test";
import { appendFileSync, mkdirSync } from "node:fs";

// Phase 4 screenshots of "How to frame it" for a group of three. No AI calls (ready-made script).
// Creates a guest: local stack, or preview with E2E_ALLOW_SIGNUP=1. Clean up with npm run e2e:cleanup.
const base = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const local = /localhost|127\.0\.0\.1/.test(base);
test.skip(!local && !(process.env.E2E_ALLOW_SIGNUP === "1" && /^https:\/\/preview-/.test(base)), "creates a guest: local stack, or preview with E2E_ALLOW_SIGNUP=1");

test("group frame guide screenshots", async ({ page }, info) => {
  test.setTimeout(120_000);
  const out = "../screens/phase4/" + (local ? "" : "preview-") + info.project.name;
  await page.route("**/api/diaries/*/art", (route) => route.fulfill({ json: { ok: true, done: true } }));
  await page.goto("/trips/new");
  await expect(page.getByRole("heading", { name: "Start a trip" })).toBeVisible({ timeout: 30_000 });
  const guest = await page.evaluate(() => JSON.parse(localStorage.getItem("wanderslate:guest") ?? "null")?.email as string | undefined);
  mkdirSync("test-results", { recursive: true });
  appendFileSync("test-results/e2e-guests.txt", `${guest}\n`);
  await page.getByRole("combobox").fill("Tsim Sha Tsui");
  await page.getByRole("option").first().click();
  await page.getByRole("button", { name: "Next →" }).click();
  await page.getByRole("button", { name: "Plan my walk" }).click();
  await page.getByRole("button", { name: "Friends", exact: true }).click();
  await page.getByRole("button", { name: "Next →" }).click();
  await page.getByRole("radio", { name: /^Heist/ }).check({ force: true });
  await page.getByRole("button", { name: "Next →" }).click();
  await page.getByRole("button", { name: "Review my walk →" }).click();
  await expect(page.getByRole("heading", { name: "Review your walk" })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Use a ready-made script" }).last().click();
  const scenes = page.getByRole("link", { name: /^(Shoot this scene|Review the take|Retake)$/ });
  await expect(scenes.first()).toBeVisible({ timeout: 30_000 });
  await scenes.first().click();
  const guide = page.getByRole("region", { name: "How to frame it" });
  await expect(guide.getByText(/^3 in the frame/)).toBeVisible();
  await expect(guide.getByRole("button", { name: "Timer", exact: true })).toBeVisible();
  await guide.screenshot({ path: out + "-group.png" });
  await guide.getByRole("button", { name: "Camera-shy", exact: true }).click();
  await guide.getByRole("button", { name: /^Scenery only/ }).click();
  await expect(guide.getByText(/^Scenery only\.$/)).toBeVisible();
  await guide.screenshot({ path: out + "-scenery.png" });
  // The choice survives a reload (remembered per scene on this phone).
  await page.reload();
  await expect(page.getByText("Scenery-only shot: the director won't ask for a person.")).toBeVisible({ timeout: 30_000 });
  // "Can't do this shot here?" swaps in a different shot at the same landmark (one AI call, local only).
  if (local) {
    await page.getByRole("button", { name: "Put people back" }).click();
    const before = await page.getByRole("heading", { level: 3 }).first().textContent();
    await page.getByRole("button", { name: "Can't do this shot here? Get a different one" }).click();
    await expect(page.getByText(/^Here's a (new shot|ready-made alternative) for this spot/)).toBeVisible({ timeout: 30_000 });
    await expect.poll(() => page.getByRole("heading", { level: 3 }).first().textContent(), { timeout: 15_000 }).not.toBe(before);
    await page.getByRole("button", { name: "Can't do this shot here? Get a different one" }).click();
    await expect(page.getByText(/already swapped once/)).toBeVisible({ timeout: 15_000 });
  }
});
