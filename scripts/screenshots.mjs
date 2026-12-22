// Captures the README / article screenshots (phone size) into docs/screenshots/.
// Public pages come from PUBLIC_URL (default production). The trip screens need a guest, so they come from the
// local stack (`aws amplifygen3 local run`), never production. Remove the guest afterwards: npm run e2e:cleanup
// Usage: node scripts/screenshots.mjs [public|trip]   (uses an installed Brave or Chrome: BROWSER_PATH)
import { chromium } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { appendFileSync, mkdirSync, rmSync } from 'node:fs'

const PUBLIC_URL = process.env.PUBLIC_URL ?? 'https://wanderslate.amplify.app'
const LOCAL = 'http://localhost:3000'
const OUT = 'docs/screenshots'
const only = process.argv[2]
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH ?? '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser' })
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
// Skip the first-visit splash, and hide the dev server's own badge.
await ctx.addInitScript(() => {
  sessionStorage.setItem('ws-seen', '1')
  addEventListener('DOMContentLoaded', () => document.head.insertAdjacentHTML('beforeend', '<style>nextjs-portal{display:none!important}</style>'))
})
const page = await ctx.newPage()
const shot = async (name) => {
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.waitForTimeout(1200)
  const png = `${OUT}/${name}.png`
  await page.screenshot({ path: png })
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '82', png, '--out', `${OUT}/${name}.jpg`], { stdio: 'ignore' })
  rmSync(png)
  console.log('saved', name)
}
const top = (locator, gap = 80) => locator.first().evaluate((el, g) => scrollTo(0, el.getBoundingClientRect().top + scrollY - g), gap)

if (only !== 'trip') {
  await page.goto(PUBLIC_URL + '/')
  await shot('01-landing')
  await page.goto(PUBLIC_URL + '/demo')
  await page.waitForTimeout(4000) // later pages load once the cover has
  await top(page.locator('.book-slot'))
  await shot('06-storybook-cover')
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight')
  await shot('07-storybook-scene')
  await page.getByText('🎬 Trailer: your trip as a short film').click()
  await page.getByRole('button', { name: '▶ Play trailer' }).click()
  await page.waitForTimeout(2500)
  await top(page.locator('canvas'))
  await shot('08-trailer')
}

if (only !== 'public') {
  await page.goto(LOCAL + '/trips/new')
  await page.getByRole('combobox').fill('Paris')
  await page.getByRole('option').first().click()
  const guest = await page.evaluate(() => JSON.parse(localStorage.getItem('wanderslate:guest'))?.email)
  mkdirSync('test-results', { recursive: true })
  appendFileSync('test-results/e2e-guests.txt', guest + '\n')
  await page.getByRole('button', { name: 'Next →' }).click()
  await page.getByRole('button', { name: 'Plan my walk' }).click()
  await page.getByRole('button', { name: 'Next →' }).click()
  await page.locator('input[type=radio][value=heist]').check({ force: true })
  await page.evaluate(() => scrollTo(0, 0))
  await shot('02-story-styles')
  await page.getByRole('button', { name: 'Next →' }).click()
  await page.getByRole('button', { name: 'Review my walk →' }).click()
  await page.getByRole('button', { name: 'Write my script →' }).waitFor({ timeout: 40_000 })
  await page.waitForTimeout(3000)
  await shot('03-walk-planner')
  await page.getByRole('button', { name: 'Write my script →' }).click()
  await page.getByRole('link', { name: 'Shoot this scene' }).first().waitFor({ timeout: 60_000 })
  await page.waitForTimeout(2500)
  await page.evaluate(() => scrollTo(0, 0))
  await shot('04-storyboard')
  await page.getByRole('link', { name: 'Shoot this scene' }).first().click()
  await page.waitForURL(/shoot/)
  await page.waitForTimeout(1500)
  await shot('05-shot-card')
}
await browser.close()
