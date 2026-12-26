// The visitor's IP address in a server action or page, for rate limits.
import { headers } from 'next/headers'

/**
 * The visitor's address from the request headers. A visitor can send their own X-Forwarded-For;
 * each proxy in front of the site then adds the address it saw, on the right, and Next.js keeps
 * the header as it is (it only fills it in when it's missing). So the trustworthy entry is the
 * one added by the outermost of our own proxies: `hops` places from the right (at least 1, which
 * is also the right answer with no proxy, when Next.js fills in the address itself).
 */
export function clientIpFrom(forwardedFor: string | null, realIp: string | null, hops: number): string {
  const entries = (forwardedFor ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (entries.length > 0) return entries[Math.max(0, entries.length - Math.max(1, hops))]!
  return realIp?.trim() || 'local'
}

/** How many proxies in front of the site add to X-Forwarded-For (TRUSTED_PROXY_HOPS, default 1). */
export function trustedProxyHops(): number {
  const n = Number(process.env.TRUSTED_PROXY_HOPS || 1)
  return Number.isInteger(n) && n >= 1 ? n : 1
}

export async function clientIp(): Promise<string> {
  const h = await headers()
  return clientIpFrom(h.get('x-forwarded-for'), h.get('x-real-ip'), trustedProxyHops())
}
