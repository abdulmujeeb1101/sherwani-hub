// A simple table for admin lists: columns describe how to show each row.
import type { ReactNode } from 'react'
import { EmptyState } from '@/components/ui/EmptyState'
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/Table'

export type Column<T> = {
  header: string
  cell: (row: T) => ReactNode
  className?: string
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  empty = 'Nothing here yet',
  caption,
}: {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => string
  empty?: string
  /** Read by screen readers; describes what the table lists. */
  caption?: string
}) {
  if (rows.length === 0) return <EmptyState title={empty} />
  return (
    <Table>
      {caption && <caption className="sr-only">{caption}</caption>}
      <THead>
        <tr>
          {columns.map((c) => (
            <TH key={c.header} className={c.className}>
              {c.header}
            </TH>
          ))}
        </tr>
      </THead>
      <TBody>
        {rows.map((row) => (
          <TR key={rowKey(row)}>
            {columns.map((c) => (
              <TD key={c.header} className={c.className}>
                {c.cell(row)}
              </TD>
            ))}
          </TR>
        ))}
      </TBody>
    </Table>
  )
}
