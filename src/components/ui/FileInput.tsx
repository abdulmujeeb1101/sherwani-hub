'use client'
// A styled file picker that lists the chosen files. Uploading is up to the form that uses it.
import { useId, useState, type ChangeEvent } from 'react'
import { Upload } from 'lucide-react'

export function FileInput({
  name,
  label,
  hint,
  accept = 'image/jpeg,image/png,image/webp',
  multiple = false,
  onFiles,
}: {
  name: string
  label: string
  hint?: string
  accept?: string
  multiple?: boolean
  onFiles?: (files: File[]) => void
}) {
  const id = useId()
  const [names, setNames] = useState<string[]>([])

  function onChange(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    setNames(files.map((f) => f.name))
    onFiles?.(files)
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold text-ink">{label}</span>
      <label
        htmlFor={id}
        className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-gold/60 bg-cream/40 px-4 py-4 text-sm text-ink/80 hover:bg-cream/70 has-focus-visible:outline-2 has-focus-visible:outline-emerald"
      >
        <Upload className="h-5 w-5 text-emerald" aria-hidden />
        <span>{names.length ? names.join(', ') : multiple ? 'Choose photos' : 'Choose a photo'}</span>
        <input
          id={id}
          name={name}
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={onChange}
          className="sr-only"
          aria-describedby={hint ? `${id}-hint` : undefined}
        />
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-ink/70">
          {hint}
        </p>
      )}
    </div>
  )
}
