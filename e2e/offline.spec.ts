import { expect, test } from "@playwright/test";
import { appendFileSync, mkdirSync } from "node:fs";

// Phase 5.3 offline: save a trip, lose signal, open the storyboard and a scene from the phone's copy, take photos
// that wait on the phone, remove one, get signal back and watch the other upload by itself.
// Needs a production build (the offline helper only runs there): local `next start`, or preview with
// E2E_ALLOW_SIGNUP=1. No AI calls (ready-made script, mocked note). Clean up with npm run e2e:cleanup.
const base = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const local = /localhost|127\.0\.0\.1/.test(base);
test.skip(
  !(local && process.env.E2E_OFFLINE === "1") && !(process.env.E2E_ALLOW_SIGNUP === "1" && /^https:\/\/preview-/.test(base)),
  "needs a production build: E2E_OFFLINE=1 with local next start, or preview with E2E_ALLOW_SIGNUP=1",
);

// "offline": the device knows it has no signal. "lie-fi": it claims to be online but nothing gets through (Wi-Fi off
// with a VPN still up, weak signal, a hotel login page): the case a real tester hit on production.
for (const mode of ["offline", "lie-fi"] as const)
  test(`${mode}: a saved trip works with no signal, and photos upload when signal returns`, async ({ page, context }, info) => {
    if (mode === "lie-fi") await page.addInitScript(() => Object.defineProperty(Navigator.prototype, "onLine", { get: () => true }));
    test.setTimeout(180_000);
    const out = "../screens/phase5/" + (local ? "" : "preview-") + info.project.name + "-" + mode;
    // Local production build: the guest limit is per connection, and every local run shares one. Give this run's
    // guest request its own made-up test address (local only; the real site takes the address from CloudFront).
    if (local) {
      const tag = "test-" + Date.now() + "-" + info.project.name;
      await page.route("**/api/guest", (route) => route.continue({ headers: { ...route.request().headers(), "x-forwarded-for": tag } }));
    }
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
    await expect(page.getByText(/^Next up · scene 1$/)).toBeVisible({ timeout: 30_000 });
    const storyboard = page.url();

    // The offline helper is running and in charge of this page.
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller)
        await new Promise((r) => navigator.serviceWorker.addEventListener("controllerchange", r, { once: true }));
    });

    // Save for offline.
    await page.getByRole("button", { name: "Save for offline" }).click();
    await expect(page.getByText("✓ Saved on this phone")).toBeVisible({ timeout: 60_000 });
    await page.getByRole("region", { name: "Offline" }).screenshot({ path: out + "-offline-saved.png" });

    // No signal: the storyboard opens from the phone's copy, with pictures.
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByText("No signal: showing the copy saved on this phone")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(/^Next up · scene 1$/)).toBeVisible();
    await expect
      .poll(() => page.locator("figure img").evaluateAll((imgs) => imgs.filter((i) => (i as HTMLImageElement).naturalWidth > 0).length), {
        timeout: 15_000,
      })
      .toBeGreaterThan(0);
    // The site's own images (logo) come from the phone too.
    const logo = page.getByRole("link", { name: "Wanderslate home" }).first().locator("img").first();
    if (await logo.count())
      await expect.poll(() => logo.evaluate((i) => (i as HTMLImageElement).naturalWidth), { timeout: 10_000 }).toBeGreaterThan(0);
    await page.screenshot({ path: out + "-offline-storyboard.png" });

    // My trips with no signal lists the trips saved on this phone; tapping one opens it.
  await page.goto("/trips");
  await expect(page.getByText("These trips are saved on this phone and open without signal.")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("region", { name: "Saved on this phone" }).getByRole("link").first().click();
  await expect(page.getByText("No signal: showing the copy saved on this phone")).toBeVisible({ timeout: 30_000 });

  // The scene opens too, and photos wait on the phone.
    await page.getByRole("link", { name: "Shoot it" }).click();
    await expect(page.getByText("No signal: this is the copy saved on your phone.")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("region", { name: "How to frame it" })).toBeVisible();
    const camera = page.locator('input[type="file"][accept^="image/jpeg"]');
    await camera.setInputFiles("e2e/fixtures/photo.jpg");
    await expect(page.getByText(/^No signal\. Your photo is saved on this phone/)).toBeVisible({ timeout: 30_000 });
    await camera.setInputFiles("e2e/fixtures/photo.jpg");
    const waiting = page.getByRole("region", { name: "Photos waiting for signal" });
    await expect(waiting.getByText("2 photos waiting for signal")).toBeVisible({ timeout: 15_000 });
    await waiting.getByRole("button", { name: "Remove waiting photo 2 from this phone" }).click();
    await expect(waiting.getByText("1 photo waiting for signal")).toBeVisible();
    await waiting.screenshot({ path: out + "-offline-waiting.png" });

    // A page that was never saved shows the "No signal" page listing saved trips.
    // (Same tab, so check it last before signal returns.)

    // Signal returns: the waiting photo uploads by itself and becomes take 1.
    await context.setOffline(false);
    await expect(page.getByText("1 waiting photo uploaded.")).toBeVisible({ timeout: 75_000 });
    await expect(page.getByRole("button", { name: "Use this take" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("region", { name: "Photos waiting for signal" }).getByText(/waiting for signal/)).toHaveCount(0);

    // Remove from this phone clears the saved copy.
    await page.goto(storyboard);
    await page.getByRole("button", { name: "Remove from this phone" }).click();
    await expect(page.getByRole("button", { name: "Save for offline" })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("wanderslate:offline-index"))).toBe("[]");
  });
