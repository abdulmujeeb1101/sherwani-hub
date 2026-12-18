import type { InputHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'
import { Field, controlClasses, fieldAria, type FieldProps } from '@/components/ui/Field'

type InputProps = FieldProps & Omit<InputHTMLAttributes<HTMLInputElement>, 'name' | 'id'>

export function Input({ label, name, hint, error, className, ...rest }: InputProps) {
  return (
    <Field label={label} name={name} hint={hint} error={error} className={className}>
      <input {...rest} {...fieldAria(name, hint, error)} className={cn(controlClasses)} />
    </Field>
  )
}
