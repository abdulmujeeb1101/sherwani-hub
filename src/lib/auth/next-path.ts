/**
 * Where to go after signing in. Only paths on this site are allowed, so a link like
 * /login?next=https://evil.example can't send people elsewhere.
 */
export function safeNextPath(next: string | null | undefined, fallback: string): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback
  return next
}
