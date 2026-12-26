import { randomInt } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { NextRequest } from 'next/server'
import sharp from 'sharp'
import { afterAll, describe, expect, it } from 'vitest'
import { db } from '@/lib/db'
import { canReadFile, saveUpload, storagePath } from '@/lib/files'
import { loginOrCreateCustomer } from '@/lib/auth/otp'
import { createSessionRecord } from '@/lib/auth/session'
import { POST as upload } from '@/app/api/upload/route'
import { GET as getPrivate } from '@/app/api/files/[id]/route'
import { GET as getMedia } from '@/app/media/[...path]/route'

const newCustomer = () => loginOrCreateCustomer(`+919${String(randomInt(0, 1e9)).padStart(9, '0')}`, { marketingWhatsapp: false })
const jpeg = (w = 64, h = 48) =>
  sharp({ create: { width: w, height: h, channels: 3, background: '#0f6b4f' } }).jpeg().toBuffer()

afterAll(async () => {
  await db.$disconnect()
})

describe('saveUpload', () => {
  it('refuses a program renamed to .jpg', async () => {
    const exe = Buffer.concat([Buffer.from('MZ'), Buffer.alloc(200)])
    await expect(saveUpload(exe, { filename: 'photo.jpg', visibility: 'PRIVATE', allow: 'image' })).rejects.toMatchObject({
      code: 'UNSUPPORTED_TYPE',
    })
  })

  it('refuses a file over 10 MB', async () => {
    const big = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(11 * 1024 * 1024)])
    await expect(saveUpload(big, { filename: 'big.jpg', visibility: 'PRIVATE', allow: 'image' })).rejects.toMatchObject({
      code: 'TOO_LARGE',
    })
  })

  it('re-saves photos as WebP and drops their metadata (location included)', async () => {
    const withExif = await sharp({ create: { width: 80, height: 60, channels: 3, background: '#7a1f2b' } })
      .jpeg()
      .withExif({ IFD0: { Artist: 'Someone', Copyright: 'Private' } })
      .toBuffer()
    expect((await sharp(withExif).metadata()).exif).toBeDefined()

    const file = await saveUpload(withExif, { filename: 'me.jpg', visibility: 'PRIVATE', allow: 'image' })

    const stored = await readFile(storagePath(file))
    const meta = await sharp(stored).metadata()
    expect(file.mime).toBe('image/webp')
    expect(meta.format).toBe('webp')
    expect(meta.exif).toBeUndefined()
  })

  it('shrinks very large photos to 2000 px on the long side', async () => {
    const png = await sharp({ create: { width: 3000, height: 1500, channels: 3, background: '#e6c877' } }).png().toBuffer()
    const file = await saveUpload(png, { filename: 'wide.png', visibility: 'PUBLIC', allow: 'image' })
    expect([file.width, file.height]).toEqual([2000, 1000])
  })

  it('accepts a short MP4 only where video is allowed', async () => {
    const mp4 = Buffer.concat([
      Buffer.from([0x00, 0x00, 0x00, 0x18]),
      Buffer.from('ftypisom'),
      Buffer.alloc(512),
    ])
    await expect(saveUpload(mp4, { filename: 'clip.mp4', visibility: 'PRIVATE', allow: 'image' })).rejects.toMatchObject({
      code: 'UNSUPPORTED_TYPE',
    })
    const file = await saveUpload(mp4, { filename: 'clip.mp4', visibility: 'PRIVATE', allow: 'image+video' })
    expect(file.mime).toBe('video/mp4')
  })
})

describe('canReadFile', () => {
  it('lets only the owner and staff see a private photo', async () => {
    const [owner, other] = await Promise.all([newCustomer(), newCustomer()])
    const file = await saveUpload(await jpeg(), { filename: 'ref.jpg', visibility: 'PRIVATE', allow: 'image', customerId: owner.id })
    expect(canReadFile(file, { customerId: owner.id })).toBe(true)
    expect(canReadFile(file, { customerId: other.id })).toBe(false)
    expect(canReadFile(file, {})).toBe(false)
    expect(canReadFile(file, { staffRole: 'TAILOR' })).toBe(true)
  })
})

describe('routes', () => {
  async function signedIn() {
    const customer = await newCustomer()
    const { token } = await createSessionRecord('CUSTOMER', customer.id)
    return { customer, cookie: `sh_session=${token}` }
  }
  /** Like a browser: the form is encoded first, so the request says how long it is. */
  async function uploadRequest(cookie: string | null, body: FormData, opts: { length?: string | null } = {}) {
    const encoded = new Response(body)
    const bytes = new Uint8Array(await encoded.arrayBuffer())
    const headers: Record<string, string> = { 'content-type': encoded.headers.get('content-type')! }
    const length = opts.length === undefined ? String(bytes.byteLength) : opts.length
    if (length !== null) headers['content-length'] = length
    if (cookie) headers.cookie = cookie
    return new NextRequest('http://localhost/api/upload', { method: 'POST', body: bytes, headers })
  }
  const formWith = async (fields: Record<string, string> = {}) => {
    const fd = new FormData()
    fd.set('file', new Blob([new Uint8Array(await jpeg())], { type: 'image/jpeg' }), 'ref.jpg')
    for (const [k, v] of Object.entries(fields)) fd.set(k, v)
    return fd
  }

  it('POST /api/upload needs a signed-in customer or staff member', async () => {
    expect((await upload(await uploadRequest(null, await formWith()))).status).toBe(401)
  })

  it('POST /api/upload refuses a body that does not say its size, or says it is too big, before reading it', async () => {
    const { cookie } = await signedIn()
    expect((await upload(await uploadRequest(cookie, await formWith(), { length: null }))).status).toBe(411)
    expect((await upload(await uploadRequest(cookie, await formWith(), { length: 'lots' }))).status).toBe(411)
    expect((await upload(await uploadRequest(cookie, await formWith(), { length: String(20 * 1024 * 1024) }))).status).toBe(413)
  })

  it('POST /api/upload stores a customer photo as private and returns where to get it', async () => {
    const { customer, cookie } = await signedIn()
    const res = await upload(await uploadRequest(cookie, await formWith({ visibility: 'PUBLIC' })))
    expect(res.status).toBe(200)
    const body = (await res.json()) as { id: string; url: string }
    expect(body.url).toBe(`/api/files/${body.id}`)
    const row = await db.file.findUniqueOrThrow({ where: { id: body.id } })
    expect(row).toMatchObject({ visibility: 'PRIVATE', customerId: customer.id })
  })

  it('GET /api/files/[id] shows a private photo to its owner only', async () => {
    const a = await signedIn()
    const b = await signedIn()
    const file = await saveUpload(await jpeg(), { filename: 'r.jpg', visibility: 'PRIVATE', allow: 'image', customerId: a.customer.id })
    const ask = (cookie: string | null) =>
      getPrivate(new NextRequest(`http://localhost/api/files/${file.id}`, { headers: cookie ? { cookie } : {} }), {
        params: Promise.resolve({ id: file.id }),
      })
    const mine = await ask(a.cookie)
    expect(mine.status).toBe(200)
    expect(mine.headers.get('content-type')).toBe('image/webp')
    expect((await ask(b.cookie)).status).toBe(404)
    expect((await ask(null)).status).toBe(404)
  })

  it('GET /api/files/[id] answers byte ranges, which Safari needs to play a stage clip', async () => {
    const a = await signedIn()
    const file = await saveUpload(await jpeg(), { filename: 'r.jpg', visibility: 'PRIVATE', allow: 'image', customerId: a.customer.id })
    const size = (await readFile(storagePath(file))).length
    const ask = (range?: string) =>
      getPrivate(new NextRequest(`http://localhost/api/files/${file.id}`, { headers: { cookie: a.cookie, ...(range ? { range } : {}) } }), {
        params: Promise.resolve({ id: file.id }),
      })

    const whole = await ask()
    expect(whole.headers.get('accept-ranges')).toBe('bytes')
    expect(whole.headers.get('content-length')).toBe(String(size))

    const first = await ask('bytes=0-1')
    expect(first.status).toBe(206)
    expect(first.headers.get('content-range')).toBe(`bytes 0-1/${size}`)
    expect(first.headers.get('content-length')).toBe('2')
    expect((await first.arrayBuffer()).byteLength).toBe(2)

    const tail = await ask('bytes=-10')
    expect(tail.headers.get('content-range')).toBe(`bytes ${size - 10}-${size - 1}/${size}`)
    expect((await ask(`bytes=${size - 4}-`)).headers.get('content-range')).toBe(`bytes ${size - 4}-${size - 1}/${size}`)
    expect((await ask(`bytes=${size + 5}-`)).status).toBe(416)
  })

  it('GET /media serves public files, cached for a year, and never private ones', async () => {
    const pub = await saveUpload(await jpeg(), { filename: 'p.jpg', visibility: 'PUBLIC', allow: 'image' })
    const priv = await saveUpload(await jpeg(), { filename: 'q.jpg', visibility: 'PRIVATE', allow: 'image' })
    const media = (key: string) =>
      getMedia(new NextRequest(`http://localhost/media/${key}`), { params: Promise.resolve({ path: key.split('/') }) })

    const ok = await media(pub.key)
    expect(ok.status).toBe(200)
    expect(ok.headers.get('cache-control')).toBe('public, max-age=31536000, immutable')
    expect(ok.headers.get('accept-ranges')).toBe('bytes')
    const part = await getMedia(new NextRequest(`http://localhost/media/${pub.key}`, { headers: { range: 'bytes=0-3' } }), {
      params: Promise.resolve({ path: pub.key.split('/') }),
    })
    expect(part.status).toBe(206)
    expect((await media(priv.key)).status).toBe(404)
    expect((await media('../../.env')).status).toBe(404)
  })
})
