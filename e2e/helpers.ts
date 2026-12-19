// Shared steps for the browser journeys.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { expect, type APIRequestContext, type Page } from '@playwright/test'

const STATE = path.join(process.cwd(), '.cache', 'e2e', 'state.json')

export type JourneyState = { phone: string; orderNumber: string }

export function saveState(state: JourneyState): void {
  mkdirSync(path.dirname(STATE), { recursive: true })
  writeFileSync(STATE, JSON.stringify(state))
}

export function loadState(): JourneyState {
  return JSON.parse(readFileSync(STATE, 'utf8')) as JourneyState
}

/** A fresh Indian mobile number per run, so OTP rate limits and old carts never get in the way. */
export function testPhone(): string {
  return `98765${String(Date.now()).slice(-5)}`
}

/** On the customer sign-in page: send a code, read it from the dev-only route, verify. */
export async function signInWithCode(page: Page, request: APIRequestContext, phone: string): Promise<void> {
  await page.getByLabel('Mobile number').fill(phone)
  await page.getByRole('button', { name: 'Send code' }).click()
  await expect(page.getByLabel('Code')).toBeVisible()
  let code: string | undefined
  await expect
    .poll(async () => {
      const res = await request.get(`/api/dev/last-otp?phone=${encodeURIComponent(`+91${phone}`)}`)
      code = res.ok() ? ((await res.json()) as { code: string }).code : undefined
      return code
    })
    .toBeTruthy()
  await page.getByLabel('Code').fill(code!)
  await page.getByRole('button', { name: 'Verify and continue' }).click()
}

/** YYYY-MM-DD, `days` from today in India time. */
export function istDatePlus(days: number): string {
  const ist = new Date(Date.now() + 5.5 * 3600_000 + days * 86_400_000)
  return ist.toISOString().slice(0, 10)
}
