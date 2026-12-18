'use client'
import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/Button'

/** "Print or save as PDF": the browser's own print dialog. */
export function PrintButton() {
  return (
    <Button variant="outline" onClick={() => window.print()} className="print:hidden">
      <Printer className="h-4 w-4" aria-hidden /> Print or save as PDF
    </Button>
  )
}
