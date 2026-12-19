// The owner picks up the order the customer journey placed: confirms the measurements, moves the
// outfit to Fabric ready and then Cutting, sees the WhatsApp update in the outbox, and the
// customer's order page then says cutting has started.
import { expect, test } from '@playwright/test'
import { loadState, signInWithCode } from './helpers'

test('owner: confirm measurements, start cutting, customer sees it', async ({ page, browser, request }) => {
  const password = process.env.DEMO_OWNER_PASSWORD
  test.skip(!password, 'DEMO_OWNER_PASSWORD is not in .env (run the seed: npx prisma db seed)')
  const { phone, orderNumber } = loadState()

  await page.goto('/admin/login')
  await page.getByLabel('Email').fill('owner@sherwanihub.local')
  await page.getByLabel('Password').fill(password!)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/admin$/)

  // Find the order and open it.
  await page.goto(`/admin/orders?q=${encodeURIComponent(orderNumber)}`)
  await page.getByRole('link', { name: orderNumber }).first().click()
  await expect(page).toHaveURL(/\/admin\/orders\/[^/]+$/)
  const orderUrl = page.url()

  // Measurements taken at the shop, confirmed.
  await page.getByRole('link', { name: 'Change' }).first().click()
  await page.getByLabel('Chest', { exact: true }).fill('100')
  await page.getByLabel('Height', { exact: true }).fill('178')
  await page.getByRole('button', { name: 'Confirm measurements' }).click()
  await expect(page.getByText(/Measurements confirmed\./)).toBeVisible()

  // New → Fabric ready → Cutting.
  await page.goto(orderUrl)
  await page.getByRole('button', { name: 'Move to Fabric ready' }).click()
  await expect(page.getByRole('button', { name: 'Move to Cutting' })).toBeVisible()
  await page.getByRole('button', { name: 'Move to Cutting' }).click()
  await expect(page.getByText('Cutting', { exact: true }).first()).toBeVisible()

  // The customer's WhatsApp update is in the outbox.
  await page.goto('/admin/messages')
  await expect(page.getByText(`Order ${orderNumber}: Cutting has started`).first()).toBeVisible()

  // As the customer (a separate browser session): the order page shows the new stage.
  const customer = await browser.newContext()
  const customerPage = await customer.newPage()
  await customerPage.goto(`/login?next=${encodeURIComponent(`/account/orders/${orderNumber}`)}`)
  await signInWithCode(customerPage, request, phone)
  await expect(customerPage).toHaveURL(new RegExp(`/account/orders/${orderNumber}$`))
  await expect(customerPage.getByText('Cutting has started').first()).toBeVisible()
  await customer.close()
})
