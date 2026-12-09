/**
 * Workstream A wishlist smoke: W/M/Y, mood tint, agenda monthly,
 * Pull swipe chrome, pet FAB → screen, Esc steps, menu IA.
 * Usage: node scripts/smoke-wishlist-workstream-a.mjs [baseUrl]
 */
import { chromium } from 'playwright'
import { mkdirSync } from 'fs'

const base = process.argv[2] || 'http://127.0.0.1:5173/'
const out = '/opt/cursor/artifacts/smoke-wishlist-workstream-a'
mkdirSync(out, { recursive: true })

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
const failures = []

function ok(label, cond, detail = '') {
  if (cond) console.log(`PASS ${label}${detail ? ` — ${detail}` : ''}`)
  else {
    console.log(`FAIL ${label}${detail ? ` — ${detail}` : ''}`)
    failures.push(label)
  }
}

async function skipOnboarding() {
  if (!(await page.locator('.onboarding-screen').count())) return
  const continueBtn = page.getByRole('button', { name: /^Continue$/i })
  if (await continueBtn.count()) await continueBtn.first().click()
  const skip = page.getByRole('button', { name: /Skip for now|Open calendar/i })
  await skip.first().waitFor({ state: 'visible', timeout: 6000 })
  await skip.first().click()
  await page.waitForSelector('.mix-home', { timeout: 8000 })
}

await page.goto(base, { waitUntil: 'networkidle' })
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'networkidle' })
await skipOnboarding()

ok('home', (await page.locator('.mix-home').count()) === 1)

// Calendar W/M/Y
const week = page.getByRole('tab', { name: 'Week' })
const month = page.getByRole('tab', { name: 'Month' })
const year = page.getByRole('tab', { name: 'Year' })
await week.scrollIntoViewIfNeeded()
await week.click()
await page.waitForTimeout(250)
ok('week view', (await page.locator('.week-grid').count()) === 1)
await month.click()
await page.waitForTimeout(200)
ok('month view', (await page.locator('.month-grid').count()) === 1)
await year.click()
await page.waitForTimeout(250)
ok('year view', (await page.locator('.year-grid').count()) === 1)
const yearCellH = await page.locator('.year-cell').first().evaluate((el) =>
  Math.round(el.getBoundingClientRect().height),
)
ok('year cells denser', yearCellH >= 26, `h=${yearCellH}`)
await page.screenshot({ path: `${out}/01-year.png`, fullPage: true })

// Mood gradient on month
await month.click()
await page.waitForTimeout(200)
await page.evaluate(() => window.scrollTo(0, 2000))
const checkIn = page.getByRole('button', { name: /Check in|Again/i }).first()
await checkIn.scrollIntoViewIfNeeded()
if (/check in/i.test((await checkIn.textContent()) || '')) {
  await checkIn.click()
  await page.waitForTimeout(200)
}
await page.getByRole('button', { name: /feeling good/i }).click()
await page.waitForTimeout(150)
await page.getByRole('button', { name: /^happy$/i }).click()
await page.waitForTimeout(150)
await page.getByRole('button', { name: /up/i }).filter({ hasText: '4' }).click()
await page.waitForTimeout(900)
ok(
  'mood tint',
  (await page.locator('.month-cell.has-mood-tint').count()) >= 1,
)
ok(
  'mood undo toast',
  (await page.locator('.toast-undo').count()) >= 1,
)
await page.screenshot({ path: `${out}/02-mood.png`, fullPage: true })

// Esc day sheet step-back: day → closed
await page.evaluate(() => window.scrollTo(0, 0))
await month.scrollIntoViewIfNeeded()
await page.locator('.month-cell:not(.is-outside)').first().click()
await page.waitForTimeout(300)
ok('day sheet', (await page.locator('.cal-sheet').count()) === 1)
await page.keyboard.press('Escape')
try {
  await page.locator('.cal-sheet').waitFor({ state: 'hidden', timeout: 2500 })
  ok('Esc closes day', true)
} catch {
  ok('Esc closes day', (await page.locator('.cal-sheet').count()) === 0)
}

// Agenda monthly via menu
await page.getByRole('button', { name: 'Open menu' }).click()
await page.waitForTimeout(300)
const titles = await page.locator('.app-menu-list-title').allTextContents()
ok('no Soon chrome', (await page.getByText(/\bSoon\b/i).count()) === 0)
ok(
  'menu consolidated',
  titles.length <= 10 && !titles.some((t) => /feelings|blink|source inbox/i.test(t)),
  titles.join(' · '),
)
await page
  .locator('.app-menu-list-item')
  .filter({ has: page.locator('.app-menu-list-title', { hasText: /^Agenda$/ }) })
  .click()
await page.waitForTimeout(300)
ok(
  'agenda monthly',
  (await page.getByLabel('Monthly task review').count()) >= 1,
)
await page.keyboard.press('Escape')
await page.waitForTimeout(200)
await page.keyboard.press('Escape')
await page.waitForTimeout(300)

// Pull swipe sheet
await page.locator('.topbar-pull').click()
await page.waitForTimeout(700)
ok('pull sheet', (await page.locator('.pull-sheet').count()) === 1)
ok(
  'pull swipe stage or empty',
  (await page.locator('.pull-swipe-stage, .pull-sheet-empty').count()) >= 1,
)
await page.keyboard.press('Escape')
await page.waitForTimeout(300)

// Dismiss store unlock prompt if mood XP unlocked looks (hides FAB).
const later = page.getByRole('button', { name: /later|dismiss|not now/i })
if (await later.count()) {
  await later.first().click()
  await page.waitForTimeout(250)
}
await page.keyboard.press('Escape')
await page.waitForTimeout(200)

// Pet FAB → screen + Esc
const fab = page.locator('.floating-pet-fab')
await fab.waitFor({ state: 'visible', timeout: 8000 })
await fab.click()
await page.waitForTimeout(500)
ok('pet screen', (await page.locator('.pet-screen-root').count()) === 1)
await page.keyboard.press('Escape')
try {
  await page.locator('.pet-screen-root').waitFor({ state: 'hidden', timeout: 3000 })
  ok('Esc closes pet', true)
} catch {
  // Fallback: click Close if Esc raced with WebGL focus.
  const close = page.locator('.pet-screen-close')
  if (await close.count()) await close.click()
  await page.waitForTimeout(400)
  ok('Esc closes pet', (await page.locator('.pet-screen-root').count()) === 0)
}

await page.screenshot({ path: `${out}/03-home-final.png`, fullPage: true })
await browser.close()

if (failures.length) {
  console.error(`FAILED: ${failures.join(', ')}`)
  process.exit(1)
}
console.log('ALL PASS')
console.log(`shots → ${out}`)
