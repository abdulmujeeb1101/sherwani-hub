import type { TextareaHTMLAttributes } from 'react'
import { Field, controlClasses, fieldAria, type FieldProps } from '@/components/ui/Field'

type TextareaProps = FieldProps & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'name' | 'id'>

export function Textarea({ label, name, hint, error, className, rows = 4, ...rest }: TextareaProps) {
  return (
    <Field label={label} name={name} hint={hint} error={error} className={className}>
      <textarea {...rest} rows={rows} {...fieldAria(name, hint, error)} className={controlClasses} />
    </Field>
  )
}
