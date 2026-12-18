'use client'
import { useActionState } from 'react'
import { staffLogin, type StaffLoginState } from '@/actions/auth'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'

export function StaffLoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(staffLogin, {} as StaffLoginState)
  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="next" value={next} />
      <Input label="Email" name="email" type="email" autoComplete="username" required defaultValue={state.email} />
      <Input label="Password" name="password" type="password" autoComplete="current-password" required />
      {state.needTotp && (
        <Input
          label="2-step code"
          name="totp"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          autoFocus
          hint="The 6-digit code from your authenticator app."
        />
      )}
      {state.error && (
        <p role="alert" className="text-sm font-medium text-maroon">
          {state.error}
        </p>
      )}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  )
}
