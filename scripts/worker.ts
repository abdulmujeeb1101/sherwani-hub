// The background worker: every 30 seconds it runs the scheduled jobs and sends due messages.
// Usage: npm run worker (`npm run dev` starts it too). Stops cleanly on Ctrl+C.
import '@/lib/data/jobs'
import { db } from '@/lib/db'
import { runWorkerTick } from '@/lib/data/worker'

const TICK_MS = 30_000
let stopping = false
let timer: NodeJS.Timeout | undefined

async function tick() {
  const { sent, errors } = await runWorkerTick()
  if (sent) console.log(`worker: sent ${sent} message${sent === 1 ? '' : 's'}`)
  for (const e of errors) console.error(`worker: ${e}`)
  if (!stopping) timer = setTimeout(tick, TICK_MS)
}

function stop() {
  stopping = true
  if (timer) clearTimeout(timer)
  void db.$disconnect().finally(() => process.exit(0))
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, stop)

console.log('worker: running every 30 seconds')
void tick()
