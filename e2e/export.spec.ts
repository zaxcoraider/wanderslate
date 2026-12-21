import { expect, test, type Page } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";

// Phase 6.4 downloads on the demo book (no sign-in): PDF, A4 print PDF, page pictures, stories, squares, poster.
// Saves what it made in screens/phase6/export/ so a person can look at it.
const OUT = "../screens/phase6/export";

async function openPanel(page: Page) {
  await page.goto("/demo");
  await page.getByText("⬇ Download: PDF, pictures, Instagram").click();
}

async function make(page: Page, name: RegExp) {
  await page.getByRole("button", { name }).click();
  const save = page.getByRole("button", { name: /^(Download|Save or share)$/ });
  await expect(save).toBeVisible({ timeout: 90_000 });
  return save;
}

test.describe("storybook downloads", () => {
  test.setTimeout(240_000);

  test("desktop: PDFs, zip of stories, poster", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop");
    mkdirSync(OUT, { recursive: true });
    await openPanel(page);

    for (const [button, file, pages] of [
      [/^Book PDF/, "pdf", true],
      [/^Home printer PDF/, "print.pdf", true],
      [/^Instagram Story/, "stories.zip", false],
      [/^Square posts/, "square.zip", false],
      [/^Cover poster/, "poster.jpg", false],
      [/^This page/, "page.jpg", false],
    ] as const) {
      const save = await make(page, button);
      const [dl] = await Promise.all([page.waitForEvent("download"), save.click()]);
      const path = `${OUT}/${file}${file === "pdf" ? "" : ""}`.replace(/\/pdf$/, "/book.pdf");
      await dl.saveAs(path);
      const bytes = readFileSync(path);
      expect(bytes.length).toBeGreaterThan(20_000);
      if (file.endsWith("pdf")) {
        expect(bytes.subarray(0, 8).toString()).toBe("%PDF-1.4");
        if (pages) expect((bytes.toString("latin1").match(/\/Type \/Page /g) ?? []).length).toBeGreaterThan(5);
      }
      if (file.endsWith("zip")) expect(bytes.readUInt32LE(0)).toBe(0x04034b50);
      if (file.endsWith("jpg")) expect(bytes[0]).toBe(0xff);
    }
  });

  test("phone: pictures go to the share sheet", async ({ page }, info) => {
    test.skip(info.project.name !== "phone");
    await openPanel(page);
    await make(page, /^This page/);
    // A phone gets the share sheet when it can share files; otherwise a plain download.
    await expect(page.getByText(/Picture ready|page-01\.jpg/)).toBeVisible();
  });
});
