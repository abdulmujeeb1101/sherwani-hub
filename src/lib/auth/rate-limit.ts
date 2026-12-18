// Counts attempts per key in fixed time windows, in the database (so it works across servers).
import { db } from '@/lib/db'

/** Records one attempt; true while the key is still within `limit` for this window. */
export async function hit(key: string, limit: number, windowSec: number): Promise<boolean> {
  const windowMs = windowSec * 1000
  const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs)
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "windowStart", "count") VALUES (${key}, ${windowStart}, 1)
    ON CONFLICT ("key", "windowStart") DO UPDATE SET "count" = "RateLimit"."count" + 1
    RETURNING "count"`
  return Number(rows[0]?.count ?? Number.POSITIVE_INFINITY) <= limit
}
