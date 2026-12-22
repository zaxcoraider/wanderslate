import { expect, test } from "@playwright/test";
import { watchPage } from "./guard";

// Public pages: no sign-in, safe to run against production.

test("home page shows the Kyoto cover and sends the security headers", async ({ page }) => {
  const guard = watchPage(page);
  const res = await page.goto("/");
  const h = res!.headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Your trip is a movie");
  await expect(page.getByRole("link", { name: "Open the whole storybook" })).toBeVisible();
  await expect(page.getByText("2. The shot")).toBeVisible();
  guard.check();
});

test("the hero book flips and opens the demo storybook, with its art and map", async ({ page }) => {
  const guard = watchPage(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page.getByText("The route · 2 of 4")).toBeVisible();
  await page.getByRole("link", { name: "Open the whole storybook" }).click();
  await expect(page).toHaveURL(/\/demo$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The lantern key");
  const map = await page.request.get("/demo/map.webp");
  expect(map.status()).toBe(200);
  expect(map.headers()["content-type"]).toContain("image/webp");
  const art = await page.request.get("/demo/art/kiyomizudera.webp");
  expect(art.status()).toBe(200);
  expect(art.headers()["content-type"]).toContain("image/webp");
  guard.check();
});

test("old sign-in links forward to My trips (there is no sign-up)", async ({ request }) => {
  const res = await request.get("/signin", { maxRedirects: 0 });
  expect(res.status()).toBe(307);
  expect(res.headers()["location"]).toMatch(/\/trips$/);
});

test("private API routes refuse a signed-out visitor", async ({ request }) => {
  expect((await request.get("/api/places/search?q=Kyoto")).status()).toBe(401);
  expect((await request.get("/api/share/not-a-real-token/map")).status()).toBe(404);
});

test("privacy page explains storage, sharing and deleting, linked from the footer", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation", { name: "Footer" }).getByRole("link", { name: "Privacy" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Your photos and your privacy" })).toBeVisible();
  for (const h of ["What we keep", "What stays on your phone", "Who can see your trips", "What sharing does", "Deleting"])
    await expect(page.getByRole("heading", { level: 2, name: h })).toBeVisible();
});
