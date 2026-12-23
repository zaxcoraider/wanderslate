import { expect, test } from "@playwright/test";

// "The app becomes your film": the home posters change the whole site, and leaving puts the house lights back on.
test("a film poster re-dresses the site, a second tap and leaving undo it", async ({ page }) => {
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).not.toHaveAttribute("data-film", /.+/);
  const heist = page.getByRole("button", { name: "Heist" });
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
