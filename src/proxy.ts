// Runs before pages. It redirects visitors without a sign-in cookie to the right login page (every
// page and action still checks the session itself: requireCustomer/requireStaff), and remembers
// the campaign tags (utm_source/medium/campaign) of a landing page for 7 days, for the order.
import { NextResponse, type NextRequest } from 'next/server'

const UTM_COOKIE = 'sh_utm'
const UTM_KEYS = ['source', 'medium', 'campaign'] as const

export function proxy(request: NextRequest) {
  const { pathname, search, searchParams } = request.nextUrl

  if (pathname.startsWith('/admin') && pathname !== '/admin/login' && !request.cookies.has('sh_admin')) {
    return toLogin(request, '/admin/login', pathname + search)
  }
  if (pathname.startsWith('/account') && !request.cookies.has('sh_session')) {
    return toLogin(request, '/login', pathname + search)
  }

  const response = NextResponse.next()
  const utm: Record<string, string> = {}
  for (const key of UTM_KEYS) {
    const value = searchParams.get(`utm_${key}`)?.trim()
    if (value) utm[key] = value.slice(0, 100)
  }
  if (Object.keys(utm).length > 0) {
    response.cookies.set(UTM_COOKIE, JSON.stringify(utm), {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 7 * 24 * 60 * 60,
    })
  }
  return response
}

function toLogin(request: NextRequest, loginPath: string, next: string) {
  const url = new URL(loginPath, request.url)
  url.searchParams.set('next', next)
  return NextResponse.redirect(url)
}

// Every page, but not Next's own files, API routes, uploads or files with an extension.
export const config = { matcher: ['/((?!_next/|api/|media/|.*\\.[a-zA-Z0-9]+$).*)'] }
