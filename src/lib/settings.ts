// Reads and writes shop settings: stored `Setting` rows over the defaults in settings-schema.ts.
import { cache } from 'react'
import type { Prisma } from '@/generated/prisma/client'
import { db } from '@/lib/db'
import { SettingsSchema, type Settings, type SettingsKey } from '@/lib/settings-schema'

/** All settings: stored values where they exist, defaults elsewhere. Cached per request. */
export const getSettings = cache(async (): Promise<Settings> => {
  const rows = await db.setting.findMany()
  const stored: Record<string, unknown> = {}
  for (const row of rows) stored[row.key] = row.value
  return SettingsSchema.parse(stored)
})

/**
 * Saves one top-level setting after checking it, and records who changed what in the audit log.
 * Throws a ZodError (and stores nothing) when the value is invalid.
 */
export async function updateSettings(
  key: SettingsKey,
  value: unknown,
  staffId: string,
): Promise<void> {
  const parsed = SettingsSchema.shape[key].parse(value) as Prisma.InputJsonValue

  await db.$transaction(async (tx) => {
    const before = await tx.setting.findUnique({ where: { key } })
    await tx.setting.upsert({
      where: { key },
      create: { key, value: parsed },
      update: { value: parsed },
    })
    await tx.auditLog.create({
      data: {
        staffId,
        action: 'settings.update',
        entity: 'Setting',
        entityId: key,
        before: (before?.value ?? undefined) as Prisma.InputJsonValue | undefined,
        after: parsed,
      },
    })
  })
}
