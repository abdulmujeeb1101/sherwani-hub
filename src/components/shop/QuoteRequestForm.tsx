'use client'
// Ask for a quote: up to 5 reference photos (uploaded as they're chosen, private to the customer),
// what they'd like, the garment, a budget range and the event date.
import { useActionState, useState } from 'react'
import { X } from 'lucide-react'
import { requestQuoteAction, type QuoteState } from '@/actions/quotes'
import { Button } from '@/components/ui/Button'
import { FileInput } from '@/components/ui/FileInput'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { toast } from '@/components/ui/Toast'
import { GARMENT_LABELS } from '@/lib/domain/types'

const MAX_PHOTOS = 5

export function QuoteRequestForm({ today }: { today: string }) {
  const [state, action, pending] = useActionState<QuoteState, FormData>(requestQuoteAction, {})
  const [photos, setPhotos] = useState<string[]>([])
  const [uploading, setUploading] = useState(false)

  async function upload(files: File[]) {
    setUploading(true)
    try {
      for (const file of files.slice(0, MAX_PHOTOS - photos.length)) {
        const body = new FormData()
        body.append('file', file)
        const res = await fetch('/api/upload', { method: 'POST', body })
        const json = (await res.json().catch(() => ({}))) as { id?: string; error?: string }
        if (!res.ok || !json.id) {
          toast(json.error ?? 'Could not upload that photo.', 'error')
          continue
        }
        const id = json.id
        setPhotos((p) => [...p, id].slice(0, MAX_PHOTOS))
      }
    } finally {
      setUploading(false)
    }
  }

  return (
    <form action={action} className="flex max-w-2xl flex-col gap-5">
      <div>
        <p className="font-semibold">Reference photos</p>
        <p className="text-sm text-ink/70">Up to {MAX_PHOTOS}: a picture you like, a screenshot, or a sketch. Only you and our team can see them.</p>
        {photos.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-3">
            {photos.map((id, i) => (
              <li key={id} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element -- private files, served by our own route */}
                <img src={`/api/files/${id}`} alt={`Reference photo ${i + 1}`} className="h-24 w-24 rounded-lg object-cover ring-1 ring-ink/10" />
                <input type="hidden" name="fileId" value={id} />
                <button
                  type="button"
                  onClick={() => setPhotos((p) => p.filter((x) => x !== id))}
                  className="absolute -right-2 -top-2 rounded-full bg-white p-1 shadow ring-1 ring-ink/15"
                  aria-label={`Remove photo ${i + 1}`}
                >
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        {photos.length < MAX_PHOTOS && (
          <div className="mt-3">
            <FileInput name="photos" label={uploading ? 'Uploading…' : 'Add photos'} hint="JPEG, PNG or WebP, up to 10 MB each." multiple onFiles={upload} />
          </div>
        )}
      </div>
      <Textarea
        label="What would you like?"
        name="description"
        rows={5}
        required
        minLength={5}
        maxLength={2000}
        hint="Colours, the embroidery you like, what to change from the photo, who it's for."
      />
      <Select
        label="Garment (if you know)"
        name="garmentType"
        options={[{ value: '', label: 'Not sure yet' }, ...Object.entries(GARMENT_LABELS).map(([value, label]) => ({ value, label }))]}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Budget from (₹, optional)" name="budgetMin" type="number" inputMode="numeric" min={1} step="1" />
        <Input label="Budget up to (₹, optional)" name="budgetMax" type="number" inputMode="numeric" min={1} step="1" />
      </div>
      <Input label="Event date (optional)" name="eventDate" type="date" min={today} />
      {state.error && (
        <p className="text-sm font-medium text-maroon" role="alert">
          {state.error}
        </p>
      )}
      <Button type="submit" size="lg" disabled={pending || uploading}>
        {pending ? 'Sending…' : 'Ask for a quote'}
      </Button>
    </form>
  )
}
