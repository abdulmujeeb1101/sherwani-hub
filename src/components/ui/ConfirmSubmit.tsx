'use client'
// A submit button that asks "Are you sure?" first (for deletes inside server-action forms).
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/Button'

export function ConfirmSubmit({ message, children, className }: { message: string; children: ReactNode; className?: string }) {
  return (
    <Button
      type="submit"
      variant="ghost"
      size="sm"
      className={className}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault()
      }}
    >
      {children}
    </Button>
  )
}
