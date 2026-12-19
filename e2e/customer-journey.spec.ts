// A new customer finds a sherwani, changes it in the studio, orders it for an event in 60 days,
// signs in with a phone code, pays the advance with the test payment page, and sees the order.
import { expect, test } from '@playwright/test'
import { istDatePlus, saveState, signInWithCode, testPhone } from './helpers'

test('customer: design, order and pay the advance', async ({ page, request }) => {
  const phone = testPhone()

  // Home → Collections → Sherwanis → a style → Customise.
  await page.goto('/')
  await page.getByRole('navigation').getByRole('link', { name: 'Collections' }).first().click()
  await expect(page).toHaveURL(/\/collections$/)
  await page.goto('/collections/sherwanis')
  await page.locator('main a[href^="/styles/"]').first().click()
  await expect(page).toHaveURL(/\/styles\//)
  await page.getByRole('link', { name: 'Customise this style' }).click()
  await expect(page).toHaveURL(/\/design\?style=/)

  // Change the embroidery and watch the server price change.
  const price = page.getByRole('region', { name: 'Price' })
  const total = price.getByText('Total', { exact: true }).locator('xpath=following-sibling::span')
  await expect(total).toHaveText(/₹/)
  await page.getByRole('navigation', { name: 'Studio steps' }).getByRole('button', { name: /^Embroidery/ }).click()
  const before = (await total.textContent()) ?? ''
  const embroidery = page.getByRole('group', { name: 'Embroidery', exact: true })
  const noneChosen = await embroidery.getByRole('radio', { name: /^None/ }).isChecked()
  await embroidery.getByText(noneChosen ? 'Heavy (with chest panel and border)' : 'None', { exact: true }).click()
  await expect(price.getByText('Updating…')).toHaveCount(0)
  await expect(total).not.toHaveText(before)

  // Add to cart → Checkout (asks to sign in first).
  await page.getByRole('button', { name: 'Add to cart' }).first().click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Add to cart' }).click()
  await expect(dialog.getByRole('heading', { name: 'Added to your cart' })).toBeVisible()
  await dialog.getByRole('link', { name: 'View cart' }).click()
  await expect(page).toHaveURL(/\/cart$/)
  await page.getByRole('link', { name: 'Checkout' }).click()
  await expect(page).toHaveURL(/\/login\?next=%2Fcheckout|\/login\?next=\/checkout/)
  await signInWithCode(page, request, phone)
  await expect(page).toHaveURL(/\/checkout$/)

  // Pickup, an event in 60 days, then pay the advance.
  await page.getByLabel('Full name').fill('Browser Test Customer')
  await expect(page.getByRole('radio', { name: /Collect from the shop/ })).toBeChecked()
  await page.getByLabel('Event date (optional)').fill(istDatePlus(60))
  const pay = page.getByRole('button', { name: /^Pay ₹/ })
  await expect(pay).toBeEnabled()
  await pay.click()
  await expect(page).toHaveURL(/\/pay\/test\//)
  await page.getByRole('button', { name: 'Payment succeeds' }).click()

  // The success page shows the order number; the account shows it confirmed.
  await expect(page.getByRole('heading', { name: 'Thank you! Your order is confirmed' })).toBeVisible()
  const orderNumber = new URL(page.url()).searchParams.get('order')
  expect(orderNumber).toBeTruthy()
  await expect(page.getByText(orderNumber!, { exact: true })).toBeVisible()
  await page.goto(`/account/orders/${orderNumber}`)
  await expect(page.getByText('Order confirmed').first()).toBeVisible()

  saveState({ phone, orderNumber: orderNumber! })
})
