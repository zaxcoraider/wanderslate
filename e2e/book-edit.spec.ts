import { expect, test, type Page } from "@playwright/test";
import { appendFileSync, mkdirSync } from "node:fs";

// Phase 6.1: make the storybook yours. Title, cover photo, dedication, a memory, a hidden scene, an ending;
// the edits show on the pages and survive "Make it again". One small AI call (captions), local only by default.
const base = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const local = /localhost|127\.0\.0\.1/.test(base);
test.skip(!local && !(process.env.E2E_ALLOW_SIGNUP === "1" && /^https:\/\/preview-/.test(base)), "creates a guest: local stack, or preview with E2E_ALLOW_SIGNUP=1");

async function shootAndKeep(page: Page, n: number) {
  await page.getByRole("link", { name: /^(Shoot this scene|Review the take|Retake)$/ }).nth(n - 1).click();
  await page.locator('input[type="file"][accept^="image/jpeg"]').setInputFiles("e2e/fixtures/photo.jpg");
  await page.getByRole("button", { name: "Use this take" }).click({ timeout: 30_000 });
  await expect(page.getByText("✓ In the can. This take goes in your storybook.")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("link", { name: "← Storyboard" }).click();
}

/** Turns pages until the one with this label is on screen. */
async function turnTo(page: Page, label: string) {
  for (let i = 0; i < 20; i++) {
    if (await page.getByRole("region", { name: label, exact: true }).isVisible()) return;
    await page.getByRole("button", { name: "Next →" }).click();
  }
  throw new Error("page not found: " + label);
}

test("edit the storybook: title, cover, dedication, memory, hidden scene, ending", async ({ page }, info) => {
  test.setTimeout(180_000);
  const out = "../screens/phase6/" + (local ? "" : "preview-") + info.project.name;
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
  await shootAndKeep(page, 1);
  await shootAndKeep(page, 2);

  await page.getByRole("link", { name: "Open the storybook" }).last().click();
  await page.getByRole("button", { name: "Make the storybook" }).click();
  // A guest's finished storybook reminds them, once and quietly, that it can be kept.
  const keep = page.getByRole("link", { name: "Save it to an account" });
  await expect(keep).toHaveAttribute("href", "/account", { timeout: 60_000 });
  await keep.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `test-results/book-guest-${test.info().project.name}.png` });
  await page.evaluate(() => scrollTo(0, 0));
  await expect(page.getByText(/^Page 1 of \d+$/)).toBeVisible({ timeout: 90_000 });

  await expect(page.locator('section[aria-label="Scene 3"]')).toHaveCount(1);
  await expect(page.locator('section[aria-label="Dedication"]')).toHaveCount(0);

  // Edit.
  await page.getByRole("button", { name: /Edit book/ }).click();
  const editor = page.getByRole("region", { name: "Edit your storybook" });
  await editor.getByLabel("Title", { exact: true }).fill("Our Kowloon Caper");
  await editor.getByRole("button", { name: /^Cover photo: scene 2,/ }).click();
  await editor.getByLabel(/^Dedication/).fill("For everyone who waited for us at the ferry.");
  const sceneBox = (n: number) => editor.locator("details").filter({ has: page.getByText(new RegExp(`^Scene ${n}$`)) });
  await sceneBox(1).locator("summary").click();
  await sceneBox(1).getByLabel(/^Your memory/).fill("It started raining right after this one.");
  await sceneBox(3).locator("summary").click();
  await sceneBox(3).getByLabel("Show this scene in the book").uncheck();
  await editor.getByLabel(/^Ending message/).fill("Same time next year?");
  await editor.getByText("Scrapbook", { exact: true }).click();
  await editor.getByRole("radio", { name: "Your photo", exact: true }).click();
  await editor.getByLabel(/^Starring/).fill("Mia and Joe");
  await editor.getByLabel(/^Everyone named here has agreed/).check();
  await editor.screenshot({ path: out + "-editor.png" });
  await editor.getByRole("button", { name: "Save changes" }).click();
  await expect(editor.getByText("Saved. Your storybook shows your changes.")).toBeVisible({ timeout: 30_000 });
  await editor.getByRole("button", { name: "Close" }).last().click();

  // The book shows it.
  await expect(page.locator('section.design-scrapbook[aria-label="Scene 1"]')).toHaveCount(1);
  await expect(page.locator('section.design-scrapbook[aria-label="Cover"]')).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1, name: "Our Kowloon Caper" })).toBeVisible();
  await expect(page.locator('section[aria-label="Scene 3"]')).toHaveCount(0);
  await turnTo(page, "Dedication");
  await expect(page.getByText("For everyone who waited for us at the ferry.")).toBeVisible();
  await page.getByRole("region", { name: "Dedication" }).screenshot({ path: out + "-dedication.png" });
  await turnTo(page, "Scene 1");
  await expect(page.getByText("It started raining right after this one.")).toBeVisible();
  await page.getByRole("region", { name: "Scene 1", exact: true }).screenshot({ path: out + "-memory.png" });
  await turnTo(page, "End credits");
  await expect(page.getByText("Same time next year?")).toBeVisible();
  await expect(page.getByText("Mia and Joe")).toBeVisible();
  await page.getByRole("region", { name: "End credits" }).screenshot({ path: out + "-credits.png" });
  await page.getByText("Contents", { exact: true }).click();
  await page.getByRole("list", { name: "Contents" }).getByRole("button").first().click();
  await expect(page.locator("section.bk-cover-photo .bk-cover-bleed img")).toHaveCount(1);
  await page.getByRole("region", { name: "Cover" }).screenshot({ path: out + "-cover-photo.png" });

  // "Make it again" keeps every change.
  const remade = page.waitForResponse((r) => r.url().includes("/assemble") && r.request().method() === "POST", { timeout: 90_000 });
  await page.getByRole("button", { name: "Make it again" }).click();
  expect((await remade).ok()).toBe(true);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Our Kowloon Caper" })).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('section[aria-label="Scene 3"]')).toHaveCount(0);
  await expect(page.locator('section[aria-label="Dedication"]')).toHaveCount(1);

  // The owner's trailer narration: lines with start times and real MP3 audio (Polly; local profile here).
  const voice = await page.evaluate(async (url) => (await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ length: 30 }) })).json(), new URL(page.url()).pathname.replace("/view", "").replace("/trips/", "/api/diaries/") + "/narration");
  expect(voice.ok).toBe(true);
  expect(voice.clips.length).toBeGreaterThan(1);
  expect(atob(voice.clips[0].audio).slice(0, 3)).toMatch(/^(ID3|\xff)/);

  // Two storybook builds at the same instant (two tabs, a double tap): one runs, the other is told to wait.
  const statuses = await page.evaluate(async (url) => {
    const go = () => fetch(url, { method: "POST" }).then((r) => r.status);
    return (await Promise.all([go(), go()])).sort();
  }, new URL(page.url()).pathname.replace("/view", "").replace("/trips/", "/api/diaries/") + "/assemble");
  expect(statuses).toEqual([200, 409]);

  // Share with a 7-day link and a password; a stranger needs the password; turning it off ends the link.
  await page.getByRole("button", { name: "Make a share link" }).click();
  const setup = page.getByRole("form", { name: "Share link options" });
  await setup.getByRole("radio", { name: "7 days" }).click();
  await setup.getByLabel(/^Password/).fill("lantern42");
  await setup.getByRole("button", { name: "Make the link" }).click();
  await expect(page.getByText(/Anyone with the link can view this storybook until .*they need the password/)).toBeVisible({ timeout: 15_000 });
  const { share } = await page.evaluate(async (url) => (await fetch(url)).json(), new URL(page.url()).pathname.replace("/view", "").replace("/trips/", "/api/diaries/") + "/book");
  expect(share.locked).toBe(true);
  const stranger = await page.context().browser()!.newContext();
  const reader = await stranger.newPage();
  await reader.goto(`${base}/d/${share.token}`);
  await expect(reader.getByRole("heading", { name: "This storybook needs a password" })).toBeVisible();
  expect((await reader.request.get(`${base}/api/share/${share.token}/map`)).status()).toBe(404);
  await reader.getByLabel("Password").fill("wrong-one");
  await reader.getByRole("button", { name: "Open the storybook" }).click();
  await expect(reader.getByRole("form", { name: "Unlock storybook" }).getByRole("alert")).toHaveText("That password isn't right.");
  await reader.getByLabel("Password").fill("lantern42");
  await reader.getByRole("button", { name: "Open the storybook" }).click();
  await expect(reader.getByRole("heading", { level: 1, name: "Our Kowloon Caper" })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Turn off the link" }).click();
  await expect(page.getByRole("button", { name: "Make a share link" })).toBeVisible();
  await reader.reload();
  await expect(reader.getByRole("heading", { name: "This storybook isn't shared" })).toBeVisible();
  await stranger.close();
});
