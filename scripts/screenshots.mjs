// Captures the README / article screenshots (phone size) into docs/screenshots/.
// Public pages come from PUBLIC_URL (default production). The signed-in screens need a throwaway user,
// so they come from SIGNUP_URL (default preview; never production). Remove that user afterwards:
//   npm run e2e:cleanup -- --env preview
// Usage: node scripts/screenshots.mjs   (uses an installed Brave or Chrome: BROWSER_PATH)
import { chromium } from 'playwright-core'
import { randomBytes } from 'node:crypto'

const PUBLIC_URL = process.env.PUBLIC_URL ?? 'https://wanderslate.amplify.app'
const SIGNUP_URL = process.env.SIGNUP_URL ?? 'https://preview-5pcj--wanderslate.amplify.app'
if (/^https:\/\/wanderslate\.amplify\.app/.test(SIGNUP_URL)) throw new Error('never sign up test users on production')
const OUT = 'docs/screenshots'
// Saved as PNG, then re-encoded to JPEG (macOS sips) to keep the repo small.
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH ?? '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser' })
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
const page = await ctx.newPage()
const shot = async (name, full = false) => {
  await page.waitForTimeout(900)
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: full })
  console.log('saved', name)
}

// Public: landing and the demo storybook.
await page.goto(PUBLIC_URL + '/')
await shot('01-landing')
await page.goto(PUBLIC_URL + '/demo')
await page.waitForLoadState('networkidle')
await shot('02-demo-cover')
for (const [n, name] of [[1, '03-demo-map'], [3, '04-demo-scene']]) {
  for (let i = 0; i < n; i++) await page.keyboard.press('ArrowRight')
  await shot(name)
}

// Signed in (preview): new trip → ready-made script → storyboard → shoot screen.
await page.goto(SIGNUP_URL + '/signin?next=/trips/new')
await page.getByRole('button', { name: 'Create an account' }).click()
await page.getByLabel('Your name').fill('Screens')
await page.getByLabel('Email').fill(`e2e-screens-${Date.now()}@example.com`)
await page.getByLabel('Password').fill(randomBytes(12).toString('base64url'))
await page.getByRole('button', { name: 'Create account' }).click()
await page.getByRole('combobox').fill('Kyoto')
await page.getByRole('option').first().click()
await page.getByText('Mystery', { exact: true }).click()
await page.evaluate(() => window.scrollTo(0, 0))
await shot('05-new-trip')
await page.getByRole('button', { name: 'Create trip' }).click()
await page.waitForURL(/\/trips\/[0-9a-f-]{36}$/)
await page.getByRole('button', { name: 'Use a ready-made script' }).click()
await page.getByRole('link', { name: /shoot this scene/i }).first().waitFor({ timeout: 30000 })
await shot('06-storyboard')
await page.getByRole('link', { name: /shoot this scene/i }).first().click()
await page.waitForURL(/shoot/)
await shot('07-shot-card')

await browser.close()
const { execFileSync } = await import('node:child_process')
const { readdirSync, rmSync } = await import('node:fs')
for (const f of readdirSync(OUT).filter((f) => f.endsWith('.png'))) {
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '82', `${OUT}/${f}`, '--out', `${OUT}/${f.replace(/\.png$/, '.jpg')}`], { stdio: 'ignore' })
  rmSync(`${OUT}/${f}`)
}
console.log('converted to JPEG')
