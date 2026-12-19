import { randomInt } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { db } from '@/lib/db'
import { submitEnquiry } from '@/lib/data/enquiries'
import { sitemapEntries } from '@/lib/data/sitemap'
import { POLICY_SLUGS } from '@/lib/policies'
import { seed } from '../../prisma/seed-data'

beforeAll(async () => {
  await seed(db, { log: () => {} })
}, 60_000)

afterAll(async () => {
  await db.$disconnect()
})

const ip = () => `10.${randomInt(0, 255)}.${randomInt(0, 255)}.${randomInt(0, 255)}`
const enquiry = { name: 'Rahul', phone: '98765 43210', email: 'rahul@example.com', message: 'Do you stitch Nehru jackets for kids?' }

describe('submitEnquiry', () => {
  it('stores the enquiry with a cleaned-up phone number', async () => {
    const message = `Kids sizes? ${randomInt(0, 1e9)}`
    expect(await submitEnquiry({ ...enquiry, message }, ip())).toEqual({ ok: true })
    expect(await db.enquiry.findFirst({ where: { message } })).toMatchObject({ phone: '+919876543210', status: 'NEW', email: 'rahul@example.com' })
  })

  it('refuses bad input, quietly drops bots, and limits each address', async () => {
    expect(await submitEnquiry({ ...enquiry, phone: '12' }, ip())).toMatchObject({ ok: false, code: 'BAD_INPUT' })
    const message = `Bot ${randomInt(0, 1e9)}`
    expect(await submitEnquiry({ ...enquiry, message, website: 'http://spam.example' }, ip())).toEqual({ ok: true })
    expect(await db.enquiry.count({ where: { message } })).toBe(0)
    const from = ip()
    for (let i = 0; i < 5; i++) expect(await submitEnquiry(enquiry, from)).toEqual({ ok: true })
    expect(await submitEnquiry(enquiry, from)).toEqual({ ok: false, code: 'RATE_LIMITED' })
  })
})

describe('sitemap', () => {
  it('lists active styles and every policy, and never hidden styles or private pages', async () => {
    const hidden = await db.style.findFirstOrThrow({ where: { active: true } })
    await db.style.update({ where: { id: hidden.id }, data: { active: false } })
    try {
      const urls = (await sitemapEntries('https://shop.example')).map((e) => e.url)
      const active = await db.style.findFirstOrThrow({ where: { active: true } })
      expect(urls).toContain(`https://shop.example/styles/${active.slug}`)
      expect(urls).not.toContain(`https://shop.example/styles/${hidden.slug}`)
      for (const slug of POLICY_SLUGS) expect(urls).toContain(`https://shop.example/policies/${slug}`)
      expect(urls).toContain('https://shop.example/faq')
      expect(urls.some((u) => /\/(admin|account|api|cart|checkout|pay)\b/.test(u))).toBe(false)
    } finally {
      await db.style.update({ where: { id: hidden.id }, data: { active: true } })
    }
  })
})
