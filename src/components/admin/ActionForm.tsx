'use client'
// A small staff form around a server action, showing its success or error message. Put a
// <SubmitButton> inside: it shows the pending label while the action runs.
import { useActionState, type ReactNode } from 'react'
import { useFormStatus } from 'react-dom'
import type { ActionState } from '@/actions/admin/orders'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'

export function ActionForm({
  action,
  children,
  className,
}: {
  action: (prev: ActionState, form: FormData) => Promise<ActionState>
  children: ReactNode
  className?: string
}) {
  const [state, formAction] = useActionState(action, {})
  return (
    <form action={formAction} className={cn('flex flex-col gap-3', className)}>
      {children}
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

export function SubmitButton({
  children,
  pendingLabel = 'Saving…',
  variant = 'primary',
}: {
  children: ReactNode
  pendingLabel?: string
  variant?: 'primary' | 'outline' | 'danger'
}) {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" variant={variant} disabled={pending}>
      {pending ? pendingLabel : children}
    </Button>
  )
}
