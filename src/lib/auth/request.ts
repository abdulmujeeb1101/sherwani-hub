// Who is making a route-handler request, read from its cookies.
import type { NextRequest } from 'next/server'
import { findSession, SESSION_COOKIE } from '@/lib/auth/session'

export async function viewerFromRequest(request: NextRequest) {
  const customerToken = request.cookies.get(SESSION_COOKIE.CUSTOMER)?.value
  const staffToken = request.cookies.get(SESSION_COOKIE.STAFF)?.value
  const [customerSession, staffSession] = await Promise.all([
    customerToken ? findSession('CUSTOMER', customerToken) : null,
    staffToken ? findSession('STAFF', staffToken) : null,
  ])
  return { customer: customerSession?.customer ?? null, staff: staffSession?.staff ?? null }
}
