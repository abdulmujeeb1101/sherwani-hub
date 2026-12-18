// One worker "tick": run the scheduled jobs (reminders etc.), then send due messages.
// Run every 30 s by scripts/worker.ts locally, or by POST /api/cron on a hosting provider.
import { processOutbox } from '@/lib/integrations/messaging/outbox'

type Job = { name: string; run: () => Promise<unknown> }
const jobs: Job[] = []

/** Adds a job to every tick (later tasks register theirs in src/lib/data/jobs.ts). */
export function registerJob(name: string, run: () => Promise<unknown>): void {
  if (!jobs.some((j) => j.name === name)) jobs.push({ name, run })
}

export async function runWorkerTick(): Promise<{ sent: number; errors: string[] }> {
  const errors: string[] = []
  for (const job of jobs) {
    try {
      await job.run()
    } catch (e) {
      errors.push(`${job.name}: ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  let sent = 0
  try {
    sent = await processOutbox()
  } catch (e) {
    errors.push(`outbox: ${e instanceof Error ? e.message : String(e)}`)
  }
  return { sent, errors }
}
