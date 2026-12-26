/**
 * Where to go after signing in. Only paths on this site are allowed, so a link like
 * /login?next=https://evil.example can't send people elsewhere. Control characters are refused
 * too: browsers drop tabs and line breaks from a URL, so "/\t/evil.example" would become
 * "//evil.example", another site.
 */
export function safeNextPath(next: string | null | undefined, fallback: string): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback
  if (/[\u0000-\u001f\u007f]/.test(next)) return fallback
  return next
}
