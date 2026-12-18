import type { InputHTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/cn'

type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'id'> & {
  name: string
  label: ReactNode
  hint?: string
}

export function Checkbox({ name, label, hint, className, ...rest }: CheckboxProps) {
  const id = `${name}-${typeof rest.value === 'string' ? rest.value : 'check'}`
  return (
    <div className={cn('flex items-start gap-3', className)}>
      <input
        {...rest}
        id={id}
        name={name}
        type="checkbox"
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded accent-emerald"
      />
      <div>
        <label htmlFor={id} className="cursor-pointer text-sm text-ink">
          {label}
        </label>
        {hint && (
          <p id={`${id}-hint`} className="text-xs text-ink/70">
            {hint}
          </p>
        )}
      </div>
    </div>
  )
}
