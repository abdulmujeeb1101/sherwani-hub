// How busy the workshop is, for the deadline check (design §5.13): outfits in production now, with
// open alteration jobs counting as a fraction of an outfit.
import { db } from '@/lib/db'
import { STAGES } from '@/lib/domain/stages'
import { getSettings } from '@/lib/settings'

const BEFORE_READY = STAGES.slice(0, STAGES.indexOf('READY'))

export async function activeLoad(): Promise<number> {
  const [items, alterations, settings] = await Promise.all([
    db.orderItem.count({ where: { stage: { in: [...BEFORE_READY] }, order: { status: { not: 'CANCELLED' } } } }),
    db.alterationJob.count({ where: { status: { notIn: ['DONE', 'CANCELLED'] } } }),
    getSettings(),
  ])
  return items + alterations * settings.deadline.alterationWeight
}
