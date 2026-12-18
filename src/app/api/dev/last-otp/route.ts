// Development only: the last sign-in code sent to a number (for trying the site and for browser
// tests). Returns 404 in production or when a real SMS provider is set.
import { devLastOtp } from '@/lib/auth/otp'

export async function GET(request: Request) {
  const phone = new URL(request.url).searchParams.get('phone') ?? ''
  const code = await devLastOtp(phone)
  if (code === null) return new Response('Not found', { status: 404 })
  return Response.json({ code })
}
