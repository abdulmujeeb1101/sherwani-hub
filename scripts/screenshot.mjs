// Saves a full-page PNG of a URL using the project's own Chromium (.cache/ms-playwright).
// Usage: node scripts/screenshot.mjs <url> <out.png> [width=1280]
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const [url, out, widthArg = '1280'] = process.argv.slice(2)
const width = Number(widthArg)
if (!url || !out || !Number.isInteger(width) || width <= 0) {
  console.error('Usage: node scripts/screenshot.mjs <url> <out.png> [width=1280]')
  process.exit(1)
}

// Playwright reads this when it loads, so set it before the import below.
process.env.PLAYWRIGHT_BROWSERS_PATH = fileURLToPath(
  new URL('../.cache/ms-playwright', import.meta.url),
)
const { chromium } = await import('@playwright/test')

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width, height: 800 } })
  await page.goto(url, { waitUntil: 'networkidle' })
  mkdirSync(path.dirname(path.resolve(out)), { recursive: true })
  await page.screenshot({ path: out, fullPage: true })
  console.log(`Saved ${out} (${width}px wide)`)
} finally {
  await browser.close()
}
