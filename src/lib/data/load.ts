// How busy the workshop is, for the deadline check (design §5.13): outfits in production now, with
// open alteration jobs counting as a fraction of an outfit. Orders still waiting for their advance
// aren't work yet (the production board leaves them out too).
import { db } from '@/lib/db'
import { STAGES } from '@/lib/domain/stages'
import { getSettings } from '@/lib/settings'

const BEFORE_READY = STAGES.slice(0, STAGES.indexOf('READY'))

export async function activeLoad(): Promise<number> {
  const [items, alterations, settings] = await Promise.all([
    db.orderItem.count({ where: { stage: { in: [...BEFORE_READY] }, order: { status: { notIn: ['CANCELLED', 'PENDING_PAYMENT'] } } } }),
    db.alterationJob.count({ where: { status: { notIn: ['DONE', 'CANCELLED'] } } }),
    getSettings(),
  ])
  return items + alterations * settings.deadline.alterationWeight
}
