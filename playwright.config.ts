import { defineConfig } from "@playwright/test";

// End-to-end checks in a real browser.
// Local (with `aws amplifygen3 local run` going):  npm run e2e
// Against a deployed site (public pages only):     E2E_BASE_URL=https://wanderslate.amplify.app npm run e2e -- public
// Uses an installed Brave or Chrome (BROWSER_PATH), so no Playwright browser download is needed.
const BRAVE = "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser";

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    launchOptions: { executablePath: process.env.BROWSER_PATH ?? BRAVE },
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 900 } } },
    { name: "phone", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } },
  ],
});
