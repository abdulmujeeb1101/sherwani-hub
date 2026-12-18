// Plain rules about a design that both the server and the browser use.
import { EMBROIDERY_LEVELS, type DesignConfig, type EmbroideryLevel } from '@/lib/domain/types'

/** Option groups that only count when there is embroidery. */
export const EMBROIDERY_DETAILS: ReadonlySet<string> = new Set(['embroidery_type', 'embroidery_colour', 'embroidery_placement'])

export function embroideryLevelOf(design: Pick<DesignConfig, 'options'>): EmbroideryLevel {
  const level = design.options.embroidery_level
  return typeof level === 'string' && (EMBROIDERY_LEVELS as readonly string[]).includes(level)
    ? (level as EmbroideryLevel)
    : 'NONE'
}

/** Just the names a summary needs from the studio catalogue. */
export type SummaryCatalog = {
  fabrics: { id: string; name: string }[]
  groups: { code: string; name: string; values: { code: string; label: string }[] }[]
}

/** A design's choices in words, in catalogue order: "Collar: Band collar", … */
export function designSummary(design: DesignConfig, catalog: SummaryCatalog): { label: string; value: string }[] {
  const fabric = design.fabric
  const lines = [
    {
      label: 'Fabric',
      value:
        fabric.kind === 'OWN'
          ? 'Your own fabric'
          : (catalog.fabrics.find((f) => f.id === fabric.fabricId)?.name ?? 'No longer available'),
    },
  ]
  const plain = embroideryLevelOf(design) === 'NONE'
  const labelsOf = (code: string, chosen: string | string[] | undefined) => {
    const group = catalog.groups.find((g) => g.code === code)
    const codes = Array.isArray(chosen) ? chosen : chosen ? [chosen] : []
    return codes.map((c) => group?.values.find((v) => v.code === c)?.label ?? c)
  }

  for (const group of catalog.groups) {
    if (group.code === 'addons' || group.code === 'monogram') continue
    if (plain && EMBROIDERY_DETAILS.has(group.code)) continue
    const labels = labelsOf(group.code, design.options[group.code])
    if (labels.length) lines.push({ label: group.name, value: labels.join(', ') })
  }
  const addOns = labelsOf('addons', design.addOns)
  if (addOns.length) {
    lines.push({ label: catalog.groups.find((g) => g.code === 'addons')?.name ?? 'Add-ons', value: addOns.join(', ') })
  }
  if (design.monogram) lines.push({ label: 'Monogram', value: design.monogram })
  if (design.notes) lines.push({ label: 'Notes', value: design.notes })
  return lines
}
