import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

// Phase 8.2: a guest adds an email and keeps the trip and its photo; a second device with its own guest trip signs in
// to the same account; expired sign-in, download, sign out and delete everything. Local stack only (reads Mailpit).
const base = process.env.E2E_BASE_URL ?? "http://localhost:3000";
test.skip(!/localhost|127\.0\.0\.1/.test(base), "reads codes from the local mail catcher");
const MAIL = "http://localhost:8025/api/v1";

async function latestCode(email: string, after: number) {
  let code = "";
  await expect
    .poll(
      async () => {
        const found = await (await fetch(`${MAIL}/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json();
        const m = (found.messages as { ID: string; Created: string }[]).find((x) => Date.parse(x.Created) >= after - 1000);
        if (!m) return "";
        const text = (await (await fetch(`${MAIL}/message/${m.ID}`)).json()).Text as string;
        return (code = text.match(/\b\d{6}\b/)?.[0] ?? "");
      },
      { timeout: 20_000 },
    )
    .toMatch(/^\d{6}$/);
  return code;
}
async function newTrip(page: Page, place: string) {
  await page.goto("/trips/new");
  await page.getByRole("combobox").fill(place);
  await page.getByRole("option").first().click();
  await page.getByRole("button", { name: "Next →" }).click();
  await page.getByRole("button", { name: "Next →" }).click();
  await page.getByRole("radio", { name: /^Heist/ }).check({ force: true });
  await page.getByRole("button", { name: "Next →" }).click();
  await page.getByRole("button", { name: /^(Create trip|Review my walk →)$/ }).click();
  await page.getByRole("button", { name: "Use a ready-made script" }).last().click();
  await expect(page.getByText(/^Next up · scene 1$/)).toBeVisible({ timeout: 30_000 });
}
const pass = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("wanderslate:guest") ?? "null") as { email: string; password: string } | null);
const claim = (page: Page, data: object) => page.evaluate((d) => fetch("/api/account/claim", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(d) }).then((r) => r.json()), data);

test("accounts: guest trips move, second device, expired sign-in, download, sign out, delete", async ({ page, browser }, info) => {
  test.setTimeout(240_000);
  const email = `e2e-account-${Date.now()}@example.com`;
  const shot = (p: Page, name: string) => p.screenshot({ path: `../screens/phase8/account-${info.project.name}-${name}.png`, fullPage: true });
  await page.route("**/api/photos/*/note", (r) => r.fulfill({ json: { ok: true, verdict: "approve", note: "Nice framing." } }));

  // Opening the page alone never makes a guest.
  await page.goto("/account");
  await expect(page.getByRole("heading", { name: "Keep your trips safe" })).toBeVisible();
  expect(await pass(page)).toBeNull();

  await newTrip(page, "Rome");
  await page.getByRole("link", { name: "Shoot this scene" }).first().click();
  await page.locator('input[type="file"][accept^="image/jpeg"]').setInputFiles("e2e/fixtures/photo.jpg");
  await expect(page.getByText("✓ In the can. This take goes in your storybook.").or(page.getByRole("button", { name: "Use this take" })).first()).toBeVisible({ timeout: 30_000 });
  const guest = (await pass(page))!;

  // A guest can't claim another guest.
  expect(await claim(page, guest)).toMatchObject({ ok: false, code: "still_guest" });

  await page.goto("/trips");
  await page.getByRole("link", { name: "Save them to an account" }).click();
  await page.getByLabel("Email").fill("not an email");
  await page.getByRole("button", { name: "Email me a code" }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("doesn't look like an email");
  await shot(page, "1-guest");
  let sent = Date.now();
  await page.getByLabel("Email").fill(email.toUpperCase());
  await page.getByRole("button", { name: "Email me a code" }).click();
  const code = await latestCode(email, sent);
  await page.getByLabel("Code").fill(code === "000000" ? "111111" : "000000");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("That code didn't work");
  await shot(page, "2-code");
  await page.getByLabel("Code").fill(`${code.slice(0, 3)} ${code.slice(3)}`);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("Done. Your trip is now saved to this account.")).toBeVisible({ timeout: 20_000 });
  await shot(page, "3-signed-in");
  expect(await pass(page)).toBeNull();
  // The old guest is gone for good, and claiming it again does nothing.
  expect(await claim(page, guest)).toMatchObject({ ok: true, moved: 0, gone: true });

  // The photo, still in the guest's old folder, opens for the account.
  await page.getByRole("link", { name: "Open My trips" }).click();
  await expect(page.getByRole("list", { name: "Your trips" }).getByRole("listitem")).toHaveCount(1, { timeout: 30_000 });
  await expect(page.getByText("Your trips are saved to your account.")).toBeVisible();
  const id = await page.evaluate(() => fetch("/api/library").then((r) => r.json()).then((b) => b.trips[0].id as string));
  const kept = await page.evaluate((d) => fetch(`/api/diaries/${d}/kept`).then((r) => r.json()).then((b) => Object.values(b.photos) as string[]), id);
  expect(kept).toHaveLength(1);
  expect((await page.request.get(kept[0])).status()).toBe(200);

  // Another device with its own guest trip: both trips end up in the account.
  const other = await (await browser.newContext({ ...info.project.use, baseURL: base })).newPage();
  await newTrip(other, "Kyoto");
  await other.goto("/account");
  await other.waitForTimeout(500);
  sent = Date.now();
  await other.getByLabel("Email").fill(email);
  await other.getByRole("button", { name: "Email me a code" }).click();
  await other.getByLabel("Code").fill(await latestCode(email, sent));
  await other.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(other.getByText("Done. Your trip is now saved to this account.")).toBeVisible({ timeout: 20_000 });
  await other.goto("/trips");
  await expect(other.getByRole("list", { name: "Your trips" }).getByRole("listitem")).toHaveCount(2, { timeout: 30_000 });

  // An expired sign-in asks for the email again. It never opens an empty guest shelf.
  const cookies = await page.context().cookies();
  await page.context().clearCookies();
  await page.goto("/trips");
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByLabel("Email")).toHaveValue(email);
  expect(await pass(page)).toBeNull();
  await page.context().addCookies(cookies);

  await page.goto("/account");
  const [zip] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download my trips" }).click()]);
  expect(zip.suggestedFilename()).toBe("wanderslate-trips.zip");
  const bytes = readFileSync(await zip.path()).toString("latin1");
  expect(bytes).toContain("trips.json");
  expect(bytes.match(/scene 1 photo 1\.jpg/g)).toHaveLength(3); // local header, central directory, trips.json
  expect(bytes).not.toContain(email);

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Keep your trips safe" })).toBeVisible({ timeout: 20_000 });
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("wanderslate:")))).toEqual([]);

  // Delete everything from the other device: the photo files really go.
  await other.goto("/account");
  await other.getByRole("button", { name: "Delete everything" }).click();
  await shot(other, "4-delete");
  await other.getByRole("button", { name: "Delete everything for good" }).click();
  await other.waitForURL(base + "/", { timeout: 30_000 });
  expect([403, 404]).toContain((await page.request.get(kept[0], { headers: { "cache-control": "no-cache" } })).status());
  await other.goto("/account");
  await expect(other.getByRole("heading", { name: "Keep your trips safe" })).toBeVisible();
  await other.context().close();
});
