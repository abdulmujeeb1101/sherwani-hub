import type { SelectHTMLAttributes } from 'react'
import { Field, controlClasses, fieldAria, type FieldProps } from '@/components/ui/Field'

type SelectProps = FieldProps &
  Omit<SelectHTMLAttributes<HTMLSelectElement>, 'name' | 'id'> & {
    options: { value: string; label: string }[]
  }

export function Select({ label, name, hint, error, className, options, ...rest }: SelectProps) {
  return (
    <Field label={label} name={name} hint={hint} error={error} className={className}>
      <select {...rest} {...fieldAria(name, hint, error)} className={controlClasses}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  )
}
