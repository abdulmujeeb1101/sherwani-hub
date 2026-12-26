// Page check: opens pages in the project's own Chromium as a guest, a customer or demo staff, and
// reports the HTTP status, where it ended up, which expected texts are there (and which must not
// be), plus a screenshot in .sdd/shots/. Sessions are made directly in the dev database (like a
// sign-in would) and deleted at the end. Needs `npm run dev` running.
//
// Usage: node --env-file=.env --import tsx .sdd/tools/page-check.ts <checks.json>
// checks.json: { "checks": [ { "as": "owner" | "sales" | "tailor" | "guest" | "customer:+91…",
//   "url": "/admin/orders/…", "click": "Button name", "expect": ["text"], "absent": ["text"],
//   "shot": "name.png", "width": 1280 } ] }
// With "click", that button is pressed first and the texts are checked once its form answers.
import { createHash, randomBytes } from 'node:crypto'
import { mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { db } from '@/lib/db'

type Check = {
  as: string
  url: string
  /** Field label → value to type, drop-down label → option to choose, and checkbox labels to tick, before pressing "click". */
  fill?: Record<string, string>
  choose?: Record<string, string>
  tick?: string[]
  click?: string
  expect?: string[]
  absent?: string[]
  shot?: string
  width?: number
}

const base = process.env.APP_URL ?? 'http://localhost:3000'
const file = process.argv[2]
if (!file) throw new Error('Usage: page-check.ts <checks.json>')
const { checks } = JSON.parse(readFileSync(file, 'utf8')) as { checks: Check[] }

const STAFF: Record<string, string> = { owner: 'owner@sherwanihub.local', sales: 'sales@sherwanihub.local', tailor: 'tailor@sherwanihub.local' }
const made: string[] = []

async function cookieFor(who: string): Promise<{ name: string; value: string } | null> {
  if (who === 'guest') return null
  const token = randomBytes(32).toString('base64url')
  const tokenHash = createHash('sha256').update(token).digest('hex')
  const expiresAt = new Date(Date.now() + 2 * 3600_000)
  if (STAFF[who]) {
    const staff = await db.staffUser.findUniqueOrThrow({ where: { email: STAFF[who] } })
    const s = await db.session.create({ data: { tokenHash, kind: 'STAFF', staffId: staff.id, expiresAt } })
    made.push(s.id)
    return { name: 'sh_admin', value: token }
  }
  if (who.startsWith('customer:')) {
    const customer = await db.customer.findUniqueOrThrow({ where: { phone: who.slice('customer:'.length) } })
    const s = await db.session.create({ data: { tokenHash, kind: 'CUSTOMER', customerId: customer.id, expiresAt } })
    made.push(s.id)
    return { name: 'sh_session', value: token }
  }
  throw new Error(`Unknown "as": ${who}`)
}

async function main() {
process.env.PLAYWRIGHT_BROWSERS_PATH = path.resolve('.cache/ms-playwright')
const { chromium } = await import('@playwright/test')
const browser = await chromium.launch()
let failures = 0
try {
  const cookies = new Map<string, { name: string; value: string } | null>()
  for (const check of checks) {
    if (!cookies.has(check.as)) cookies.set(check.as, await cookieFor(check.as))
    const cookie = cookies.get(check.as)!
    const context = await browser.newContext({ viewport: { width: check.width ?? 1280, height: 900 } })
    if (cookie) await context.addCookies([{ ...cookie, url: base }])
    const page = await context.newPage()
    const response = await page.goto(new URL(check.url, base).href, { waitUntil: 'networkidle' })
    // Fields are looked up inside the form of the button to press (labels like "Reason" repeat).
    const scope = check.click ? page.locator('form').filter({ has: page.getByRole('button', { name: check.click, exact: true }) }) : page.locator('body')
    for (const [label, value] of Object.entries(check.fill ?? {})) await scope.getByLabel(label, { exact: true }).fill(value)
    for (const [label, option] of Object.entries(check.choose ?? {})) await scope.getByLabel(label, { exact: true }).selectOption({ label: option })
    for (const label of check.tick ?? []) await scope.getByLabel(label, { exact: true }).check()
    if (check.click) {
      // A server action is a POST to the page; its answer carries the message or the refreshed page.
      const answered = page.waitForResponse((r) => r.request().method() === 'POST', { timeout: 30_000 })
      await scope.getByRole('button', { name: check.click, exact: true }).click()
      await answered
      await page.waitForLoadState('networkidle')
      await page.waitForTimeout(800)
    }
    const text = await page.locator('body').innerText()
    const missing = (check.expect ?? []).filter((t) => !text.includes(t))
    const present = (check.absent ?? []).filter((t) => text.includes(t))
    const ids = await page.evaluate(() => {
      const seen = new Map<string, number>()
      for (const el of document.querySelectorAll('[id]')) seen.set(el.id, (seen.get(el.id) ?? 0) + 1)
      return [...seen].filter(([, n]) => n > 1).map(([id]) => id)
    })
    if (check.shot) {
      mkdirSync('.sdd/shots', { recursive: true })
      await page.screenshot({ path: path.join('.sdd/shots', check.shot), fullPage: true })
    }
    const ok = missing.length === 0 && present.length === 0 && ids.length === 0
    if (!ok) failures += 1
    const where = new URL(page.url()).pathname + new URL(page.url()).search
    console.log(
      `${ok ? 'OK  ' : 'FAIL'} ${check.as.padEnd(8)} ${check.url} → ${response?.status() ?? '?'} ${where}` +
        (missing.length ? `\n     missing: ${JSON.stringify(missing)}` : '') +
        (present.length ? `\n     should not show: ${JSON.stringify(present)}` : '') +
        (ids.length ? `\n     repeated ids: ${JSON.stringify(ids)}` : ''),
    )
    await context.close()
  }
} finally {
  await browser.close()
  await db.session.deleteMany({ where: { id: { in: made } } })
  await db.$disconnect()
}
console.log(failures === 0 ? 'All page checks passed.' : `${failures} page check(s) failed.`)
process.exitCode = failures === 0 ? 0 : 1
}

void main()
