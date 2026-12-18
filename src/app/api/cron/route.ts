// Runs one worker tick when a hosting scheduler calls it (e.g. every minute).
// Needs the header "Authorization: Bearer <CRON_SECRET>".
import { timingSafeEqual } from 'node:crypto'
import '@/lib/data/jobs'
import { runWorkerTick } from '@/lib/data/worker'

function authorised(header: string | null): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret || !header) return false
  const expected = Buffer.from(`Bearer ${secret}`)
  const given = Buffer.from(header)
  return given.length === expected.length && timingSafeEqual(given, expected)
}

export async function POST(request: Request) {
  if (!authorised(request.headers.get('authorization'))) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const result = await runWorkerTick()
  return Response.json({ ok: true, ...result })
}
