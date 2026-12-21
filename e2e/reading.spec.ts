import { expect, test } from "@playwright/test";

// The demo book (no sign-in): illustrated chapter and route pages, photo zoom, page-turn taps on a phone, ambience.
test("reading: illustrations, zoom, edge taps, ambience", async ({ page }, info) => {
  await page.goto("/demo");
  const next = page.getByRole("button", { name: "Next →" });
  await expect(next).toBeVisible({ timeout: 30_000 });
  // Progressive loading: far pages wait, then the whole book loads a few seconds later.
  const lazyImgs = page.locator('.book-print-all img[loading="lazy"]');
  expect(await lazyImgs.count()).toBeGreaterThan(0);
  await expect(lazyImgs).toHaveCount(0, { timeout: 8_000 });
  await expect(page.locator(".bk-stop-art img").first()).toBeAttached();
  await expect(page.locator(".bk-chapter-art img").first()).toBeAttached();

  // Open a scene photo full screen, zoom with a double tap, close with Escape.
  const photo = page.locator(".book-slot:not(.hidden) .bk-photo img").first();
  for (let i = 0; i < 6 && !(await photo.isVisible()); i++) await next.click();
  await photo.click();
  const zoom = page.getByRole("dialog", { name: /^Photo:/ });
  await expect(zoom).toBeVisible();
  const box = (await zoom.locator("img").boundingBox())!;
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  await expect(zoom.locator("img")).toHaveAttribute("style", /scale\(2\.5\)/);
  await page.keyboard.press("Escape");
  await expect(zoom).toBeHidden();

  // On a phone, tapping the right edge of the page turns it.
  if (info.project.name === "phone") {
    const label = async () => page.locator(".book-slot:not(.hidden) section").first().getAttribute("aria-label");
    const before = await label();
    const reader = page.locator(".book-slot:not(.hidden) section").first();
    const r = (await reader.boundingBox())!;
    await page.touchscreen.tap(r.x + r.width * 0.92, r.y + r.height * 0.2);
    await expect.poll(label).not.toBe(before);
  }

  // Ambience is off until asked, and mutes again.
  const sound = page.getByRole("button", { name: /Ambience/ });
  await expect(sound).toHaveAttribute("aria-pressed", "false");
  await sound.click();
  await expect(sound).toHaveAttribute("aria-pressed", "true");
  await sound.click();
  await expect(sound).toHaveAttribute("aria-pressed", "false");
});
