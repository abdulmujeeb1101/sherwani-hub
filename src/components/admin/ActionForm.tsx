'use client'
// A small staff form around a server action, showing its success or error message.
import { useActionState, type ReactNode } from 'react'
import type { ActionState } from '@/actions/admin/orders'
import { cn } from '@/lib/cn'

export function ActionForm({
  action,
  children,
  className,
}: {
  action: (prev: ActionState, form: FormData) => Promise<ActionState>
  children: (pending: boolean) => ReactNode
  className?: string
}) {
  const [state, formAction, pending] = useActionState(action, {})
  return (
    <form action={formAction} className={cn('flex flex-col gap-3', className)}>
      {children(pending)}
      {state.error && (
        <p className="text-sm font-medium text-maroon" role="alert">
          {state.error}
        </p>
      )}
      {state.ok && (
        <p className="break-all text-sm text-emerald-deep" role="status">
          {state.ok}
        </p>
      )}
    </form>
  )
}
