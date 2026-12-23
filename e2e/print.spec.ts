import { expect, test } from "@playwright/test";

// Printing from the browser: every book page on its own whole sheet, even from the two-page desktop view.
test("print gives one full A5 page per sheet, named after the book", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop");
  await page.goto("/demo");
  const pages = await page.locator(".book-slot").count();
  await page.waitForTimeout(3500); // far pages load their pictures after 3 s

  const pdf = (await page.pdf({ preferCSSPageSize: true, printBackground: true })).toString("latin1");
  expect((pdf.match(/\/Type\s*\/Page\b(?!s)/g) ?? []).length).toBe(pages);
  expect(pdf).toMatch(/\/MediaBox\s*\[0 0 (419|420)/);

  // The painted frame is a loaded picture on every page, opened or not (Safari drops backgrounds of unopened pages).
  const frames = await page.locator(".book-page > .bk-frame").evaluateAll((els) => els.filter((e) => (e as HTMLImageElement).naturalWidth > 0).length);
  expect(frames).toBe(pages);

  await page.emulateMedia({ media: "print" });
  const boxes = await page.locator(".book-slot .book-page").evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x) })));
  for (const b of boxes) {
    expect(b).toEqual(boxes[0]); // same size, same left edge: nothing side by side
    expect(b.w).toBe(559); // 148 mm
  }
  const title = await page.evaluate(() => {
    window.dispatchEvent(new Event("beforeprint"));
    const during = document.title;
    window.dispatchEvent(new Event("afterprint"));
    return [during, document.title];
  });
  expect(title[0]).toBe("The lantern key");
  expect(title[1]).not.toBe("The lantern key");
});
