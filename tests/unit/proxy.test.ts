import { NextRequest } from 'next/server'
import { describe, expect, it } from 'vitest'
import { safeNextPath } from '@/lib/auth/next-path'
import { clientIpFrom } from '@/lib/client-ip'
import { proxy } from '@/proxy'

const visit = (path: string, cookies: Record<string, string> = {}) => {
  const req = new NextRequest(`http://localhost:3000${path}`)
  for (const [k, v] of Object.entries(cookies)) req.cookies.set(k, v)
  return proxy(req)
}
const location = (res: Response) => res.headers.get('location')

describe('proxy', () => {
  it('sends staff pages to the staff login when not signed in', () => {
    expect(location(visit('/admin/orders?status=late'))).toBe(
      'http://localhost:3000/admin/login?next=%2Fadmin%2Forders%3Fstatus%3Dlate',
    )
  })

  it('lets the staff login page itself through', () => {
    expect(location(visit('/admin/login'))).toBeNull()
  })

  it('sends account pages to the customer login when not signed in', () => {
    expect(location(visit('/account/orders'))).toBe('http://localhost:3000/login?next=%2Faccount%2Forders')
  })

  it('lets signed-in visitors through (the page itself still checks the session)', () => {
    expect(location(visit('/admin/orders', { sh_admin: 'x' }))).toBeNull()
    expect(location(visit('/account', { sh_session: 'x' }))).toBeNull()
  })

  it('does not treat a customer cookie as a staff sign-in', () => {
    expect(location(visit('/admin', { sh_session: 'x' }))).toContain('/admin/login')
  })

  it('remembers the campaign tags of a landing page for 7 days', () => {
    const cookie = visit('/collections?utm_source=instagram&utm_campaign=diwali&color=red').cookies.get('sh_utm')
    expect(JSON.parse(cookie!.value)).toEqual({ source: 'instagram', campaign: 'diwali' })
    expect(cookie).toMatchObject({ maxAge: 7 * 24 * 60 * 60, httpOnly: true })
  })

  it('leaves the tags alone on pages without them, and keeps them short', () => {
    expect(visit('/collections').cookies.get('sh_utm')).toBeUndefined()
    const long = visit(`/?utm_source=${'x'.repeat(500)}`).cookies.get('sh_utm')
    expect(JSON.parse(long!.value).source).toHaveLength(100)
  })
})

describe('safeNextPath', () => {
  it.each([
    ['/account/orders', '/account/orders'],
    ['/design?style=ivory', '/design?style=ivory'],
    ['https://evil.example', '/account'],
    ['//evil.example', '/account'],
    ['/\\evil.example', '/account'],
    // Browsers drop tabs and line breaks from a URL, so "/\t/evil" would become "//evil".
    ['/\t/evil.example', '/account'],
    ['/\n/evil.example', '/account'],
    ['/account\r\nSet-Cookie: x=1', '/account'],
    ['/\u0000x', '/account'],
    ['/\u007f/evil.example', '/account'],
    ['', '/account'],
    [null, '/account'],
  ])('%j → %s', (input, expected) => {
    expect(safeNextPath(input, '/account')).toBe(expected)
  })
})

describe('clientIpFrom', () => {
  it.each([
    // x-forwarded-for, x-real-ip, trusted proxies in front, expected
    ['2.2.2.2', null, 1, '2.2.2.2'],
    // A visitor's own X-Forwarded-For is kept and added to, so only the proxy's entry counts.
    ['6.6.6.6, 2.2.2.2', null, 1, '2.2.2.2'],
    ['6.6.6.6, 2.2.2.2, 10.0.0.1', null, 2, '2.2.2.2'],
    ['2.2.2.2', null, 2, '2.2.2.2'],
    ['6.6.6.6, 2.2.2.2', null, 0, '2.2.2.2'],
    [null, '3.3.3.3', 1, '3.3.3.3'],
    [null, null, 1, 'local'],
    [' , ', null, 1, 'local'],
  ])('%j / %j / %i → %s', (forwarded, realIp, hops, expected) => {
    expect(clientIpFrom(forwarded, realIp, hops)).toBe(expected)
  })
})
