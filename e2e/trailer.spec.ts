import { expect, test } from "@playwright/test";
import { mkdirSync, statSync } from "node:fs";

// Phase 7 trailer on the demo book (no sign-in): frames from a 15 s film, then a saved video file.
const OUT = "../screens/phase7";

test("trailer: plays, and saves a real video", async ({ page }, info) => {
  test.setTimeout(120_000);
  mkdirSync(OUT, { recursive: true });
  await page.goto("/demo");
  await page.getByText("🎬 Trailer: your trip as a short film").click();
  const studio = page.locator("details", { has: page.getByText("🎬 Trailer") });
  await studio.getByRole("radio", { name: "15 s" }).click();
  await expect(studio.getByLabel(/Narrator/)).toBeChecked();
  if (info.project.name === "desktop") await studio.getByRole("radio", { name: /^Horizontal/ }).click();
  await studio.getByRole("button", { name: "▶ Play trailer" }).click();
  const canvas = studio.locator("canvas");
  for (const at of [1.5, 4, 7, 10, 13.5]) {
    await page.waitForTimeout(at === 1.5 ? 1700 : 2500);
    await canvas.screenshot({ path: `${OUT}/${info.project.name}-${String(at).replace(".", "_")}s.png` });
  }
  await expect(studio.getByRole("button", { name: "▶ Play trailer" })).toBeVisible({ timeout: 10_000 });

  await studio.getByRole("button", { name: "⬇ Save as video" }).click();
  await expect(studio.getByText(/Recording in real time/)).toBeVisible();
  const link = studio.getByRole("link", { name: "Download video" });
  await expect(link).toBeVisible({ timeout: 40_000 });
  const download = page.waitForEvent("download");
  await link.click();
  const file = `${OUT}/${(await download).suggestedFilename()}`;
  await (await download).saveAs(file);
  expect(statSync(file).size).toBeGreaterThan(200_000);
});
