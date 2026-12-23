import { expect, test } from "@playwright/test";

// "The app becomes your film": the home posters change the whole site until it is turned off.
test("a film poster re-dresses the site, a second tap and the header button undo it", async ({ page }) => {
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).not.toHaveAttribute("data-film", /.+/);
  const heist = page.getByRole("button", { name: "Heist", exact: true });
  await heist.click();
  await expect(html).toHaveAttribute("data-film", "heist");
  await expect(page.getByText("Now showing: Heist.")).toBeVisible();
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)).toBe("rgb(13, 35, 64)");
  await heist.click();
  await expect(html).not.toHaveAttribute("data-film", /.+/);

  // The demo is a mystery; going home from it is not.
  await page.goto("/demo");
  await expect(html).toHaveAttribute("data-film", "mystery");
  await page.getByRole("link", { name: "Wanderslate home" }).first().click();
  await expect(html).not.toHaveAttribute("data-film", /.+/);
});

test("the picked film stays on other pages and after a reload, gives way to a book, and turns off in the header", async ({ page }) => {
  await page.goto("/");
  const html = page.locator("html");
  await page.getByRole("button", { name: "Heist", exact: true }).click();
  await page.getByRole("contentinfo").getByRole("link", { name: "Privacy" }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(html).toHaveAttribute("data-film", "heist");
  await page.reload();
  await expect(html).toHaveAttribute("data-film", "heist");
  const off = page.getByRole("button", { name: "Turn off the Heist look" });
  await expect(off).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

  // The demo is a mystery with no off button; leaving it brings the pick back.
  await page.getByRole("contentinfo").getByRole("link", { name: "Demo storybook" }).click();
  await expect(html).toHaveAttribute("data-film", "mystery");
  await expect(off).toHaveCount(0);
  await page.getByRole("link", { name: "Wanderslate home" }).first().click();
  await expect(html).toHaveAttribute("data-film", "heist");

  await off.click();
  await expect(html).not.toHaveAttribute("data-film", /.+/);
  await page.reload();
  await expect(html).not.toHaveAttribute("data-film", /.+/);
});

test("nothing on the home page is invisible before you scroll, and no page scrolls sideways in any film", async ({ page }) => {
  await page.goto("/");
  const faded = await page.locator(".reveal").evaluateAll((els) => els.filter((e) => Number(getComputedStyle(e).opacity) < 1).length);
  expect(faded).toBe(0);
  for (const name of ["Adventure", "Heist", "Romance", "Mystery", "Comedy", "Sci-fi"]) {
    await page.getByRole("button", { name, exact: true }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), name).toBeLessThanOrEqual(0);
  }
});

test("on a phone, Next stays above the bottom bar in the demo", async ({ page }, info) => {
  test.skip(info.project.name !== "phone");
  await page.goto("/demo");
  const next = await page.getByRole("button", { name: "Next →" }).boundingBox();
  const bar = await page.getByRole("navigation", { name: "Main places" }).or(page.locator("nav").last()).last().boundingBox();
  expect(next!.y + next!.height).toBeLessThanOrEqual(bar!.y + 1);
});

const base = process.env.E2E_BASE_URL ?? "http://localhost:3000";
test("a trip started from a picked film has that style chosen", async ({ page }) => {
  test.skip(!/localhost|127\.0\.0\.1/.test(base), "creates a guest: local stack only");
  await page.goto("/");
  await page.getByRole("button", { name: "Heist", exact: true }).click();
  await page.getByRole("link", { name: "Start a trip in this film" }).click();
  await page.getByRole("combobox").fill("Rome");
  await page.getByRole("option").first().click();
  await expect(page.locator("html")).toHaveAttribute("data-film", "heist");
  await page.getByRole("button", { name: "Next →" }).click();
  await page.getByRole("button", { name: "Next →" }).click();
  await expect(page.getByRole("radio", { name: /Heist/ })).toBeChecked();
  // Another choice here is for this trip only.
  await page.getByRole("radio", { name: /^Romance/ }).check({ force: true });
  await expect(page.locator("html")).toHaveAttribute("data-film", "romance");
  await page.getByRole("link", { name: "Wanderslate home" }).first().click();
  await expect(page.locator("html")).toHaveAttribute("data-film", "heist");
});
