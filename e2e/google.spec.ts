import { expect, test, type Page } from "@playwright/test";
import { appendFileSync } from "node:fs";

// Continue with Google. Google's own page and the backend's exchange with it can't run locally, so this stands in for
// them: "Google" signs the browser in to a real local account, then sends it back the way the backend does.
// The real round trip is checked by hand on preview. Local stack only.
const base = process.env.E2E_BASE_URL ?? "http://localhost:3000";
test.skip(!/localhost|127\.0\.0\.1/.test(base), "stands in for Google on the local stack");
const AUTH = "http://localhost:3001/auth";
const MAIL = "http://localhost:8025/api/v1";
const headers = { apikey: "hpk_v1.local", origin: base };

async function standInForGoogle(page: Page, email: string, answer: { cancel: boolean }) {
  await page.route("**/auth/methods", async (r) => {
    const res = await r.fetch();
    await r.fulfill({ response: res, json: { ...(await res.json()), social: [{ id: "google", name: "Google" }] } });
  });
  await page.route("**/auth/sign-in/social", (r) => {
    const { provider, callbackURL, errorCallbackURL } = r.request().postDataJSON() as Record<string, string>;
    expect(errorCallbackURL).toBe(`${base}/account?from=google`);
    expect(provider).toBe("google");
    expect(callbackURL).toBe(`${base}/account?from=google`);
    return r.fulfill({
      json: { url: "https://accounts.google.com/stand-in", redirect: false },
      headers: { "access-control-allow-origin": base, "access-control-allow-credentials": "true" },
    });
  });
  await page.route("https://accounts.google.com/stand-in", async (r) => {
    if (answer.cancel) return r.fulfill({ status: 302, headers: { location: `${base}/account?from=google&error=access_denied` } });
    await page.request.post(`${AUTH}/email-otp/send-verification-otp`, { headers, data: { email, type: "sign-in" } });
    let otp = "";
    await expect
      .poll(async () => {
        const found = await (await fetch(`${MAIL}/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json();
        if (!found.messages[0]) return "";
        return (otp = ((await (await fetch(`${MAIL}/message/${found.messages[0].ID}`)).json()).Text as string).match(/\b\d{6}\b/)?.[0] ?? "");
      })
      .toMatch(/^\d{6}$/);
    expect((await page.request.post(`${AUTH}/sign-in/email-otp`, { headers, data: { email, otp } })).ok()).toBeTruthy();
    return r.fulfill({ status: 302, headers: { location: `${base}/account?from=google` } });
  });
}

test("google: hidden until switched on, cancel changes nothing, guest trips move over", async ({ page }, info) => {
  test.setTimeout(120_000);
  const google = page.getByRole("button", { name: "Continue with Google" });
  await page.goto("/account");
  await expect(page.getByRole("button", { name: "Email me a code" })).toBeVisible();
  if (!(await (await page.request.get(`${AUTH}/methods`, { headers })).json()).social.length) await expect(google).toHaveCount(0);

  const answer = { cancel: true };
  const email = `e2e-google-${info.project.name}-${Date.now()}@example.com`;
  appendFileSync("test-results/e2e-guests.txt", email + "\n");
  await standInForGoogle(page, email, answer);

  // A guest with one trip.
  await page.goto("/trips/new");
  await page.getByRole("combobox").fill("Rome");
  await page.getByRole("option").first().click();
  for (let i = 0; i < 2; i++) await page.getByRole("button", { name: "Next →" }).click();
  await page.getByRole("radio", { name: /^Heist/ }).check({ force: true });
  await page.getByRole("button", { name: "Next →" }).click();
  await page.getByRole("button", { name: "Create trip" }).click();
  await page.getByRole("button", { name: "Use a ready-made script" }).last().click();
  await expect(page.getByText(/^Next up · scene 1$/)).toBeVisible({ timeout: 30_000 });

  // The header offers sign-in.
  await page.goto("/trips");
  await page.screenshot({ path: `test-results/header-guest-${info.project.name}.png` });
  await page.getByRole("banner").getByRole("link", { name: "Sign in" }).click();
  await expect(google).toBeVisible();
  await page.screenshot({ path: `test-results/google-${info.project.name}.png` });
  await google.click();
  await expect(page.locator("main").getByRole("alert")).toContainText("Google sign-in didn't finish", { timeout: 20_000 });
  await expect(page).toHaveURL(`${base}/account`);
  expect(await page.evaluate(() => !!localStorage.getItem("wanderslate:guest"))).toBe(true);

  answer.cancel = false;
  await google.click();
  await expect(page.getByText("Done. Your trip is now saved to this account.")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(email)).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("wanderslate:guest"))).toBeNull();
  await expect(page.getByRole("banner").getByRole("link", { name: "Your account" })).toHaveText(email[0]!);
  await page.getByRole("link", { name: "Open My trips" }).click();
  await expect(page.getByRole("list", { name: "Your trips" }).getByRole("listitem")).toHaveCount(1, { timeout: 30_000 });
  await page.screenshot({ path: `test-results/header-account-${info.project.name}.png` });

  // The session runs out: Google is offered again, never an empty guest shelf.
  const cookies = await page.context().cookies();
  await page.context().clearCookies();
  await page.goto("/trips");
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible({ timeout: 20_000 });
  await expect(google).toBeVisible();
  await page.context().addCookies(cookies);

  await page.goto("/account");
  await page.getByRole("button", { name: "Delete everything" }).click();
  await page.getByRole("button", { name: "Delete everything for good" }).click();
  await page.waitForURL(base + "/", { timeout: 30_000 });
  await expect(page.getByRole("banner").getByRole("link", { name: "Sign in" })).toBeVisible();
});
