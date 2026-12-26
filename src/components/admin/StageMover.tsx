'use client'
// Big buttons to move an outfit to its next stage, with an optional note and stage photos or short
// clips (the customer sees them on their order page). Used on the tailor's phone page and the order page.
import { useState, useTransition } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { Camera } from 'lucide-react'
import { moveItemStage } from '@/actions/admin/orders'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { toast } from '@/components/ui/Toast'
import { STAGE_NAMES } from '@/lib/stage-names'
import type { Stage } from '@/generated/prisma/client'

export function StageMover({
  itemId,
  version,
  next,
  canAddPhotos = true,
  size = 'lg',
}: {
  itemId: string
  version: number
  next: Stage[]
  canAddPhotos?: boolean
  size?: 'md' | 'lg'
}) {
  const router = useRouter()
  const [note, setNote] = useState('')
  const [photos, setPhotos] = useState<{ id: string; url: string; video: boolean }[]>([])
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  async function upload(files: FileList | null) {
    if (!files?.length) return
    setUploading(true)
    try {
      for (const file of Array.from(files).slice(0, 10 - photos.length)) {
        const body = new FormData()
        body.append('file', file)
        const res = await fetch('/api/upload', { method: 'POST', body })
        const json = (await res.json().catch(() => ({}))) as { id?: string; url?: string; error?: string }
        if (!res.ok || !json.id || !json.url) {
          toast(json.error ?? 'Could not upload that file.', 'error')
          continue
        }
        setPhotos((p) => [...p, { id: json.id!, url: json.url!, video: file.type.startsWith('video/') }])
      }
    } finally {
      setUploading(false)
    }
  }

  function move(to: Stage) {
    setError(null)
    start(async () => {
      const result = await moveItemStage({ itemId, to, expectedVersion: version, note: note || undefined, mediaFileIds: photos.map((p) => p.id) })
      if (result.error) setError(result.error)
      else {
        toast(`Moved to ${STAGE_NAMES[to]}`)
        setNote('')
        setPhotos([])
        router.refresh()
      }
    })
  }

  if (next.length === 0) return null
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        {next.map((to) => (
          <Button key={to} size={size} onClick={() => move(to)} disabled={pending || uploading} className={size === 'lg' ? 'min-h-14 flex-1 text-base' : ''}>
            {pending ? 'Moving…' : `Move to ${STAGE_NAMES[to]}`}
          </Button>
        ))}
      </div>
      <Input label="Note (optional)" name={`note-${itemId}`} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      {canAddPhotos && (
        <div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-emerald px-4 py-2.5 text-sm font-semibold text-emerald hover:bg-emerald/5">
            <Camera className="h-5 w-5" aria-hidden />
            {uploading ? 'Uploading…' : 'Add stage photos or a clip'}
            <input type="file" accept="image/jpeg,image/png,image/webp,video/mp4" multiple capture="environment" className="sr-only" onChange={(e) => upload(e.target.files)} />
          </label>
          {photos.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {photos.map((p) => (
                <li key={p.id} className={p.video ? 'h-20 w-28 overflow-hidden rounded border border-ink/15 bg-ink' : 'relative h-20 w-16 overflow-hidden rounded border border-ink/15'}>
                  {p.video ? (
                    <video src={p.url} muted playsInline preload="metadata" aria-label="Stage clip" className="h-full w-full object-cover" />
                  ) : (
                    <Image src={p.url} alt="Stage photo" fill unoptimized className="object-cover" />
                  )}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-1 text-xs text-ink/60">Photos and short MP4 clips go with the next move, and the customer can see them.</p>
        </div>
      )}
      {error && (
        <p className="text-sm font-medium text-maroon" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
