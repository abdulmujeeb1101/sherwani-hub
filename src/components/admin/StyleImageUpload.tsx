'use client'
// Adds a photo to a style: uploads it as a public file, then attaches it with its description.
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { addStyleImageAction } from '@/actions/admin/catalog'
import { Button } from '@/components/ui/Button'
import { FileInput } from '@/components/ui/FileInput'
import { Input } from '@/components/ui/Input'
import { toast } from '@/components/ui/Toast'

export function StyleImageUpload({ styleId, styleName }: { styleId: string; styleName: string }) {
  const router = useRouter()
  const [file, setFile] = useState<File | null>(null)
  const [alt, setAlt] = useState(styleName)
  const [busy, setBusy] = useState(false)

  async function add() {
    if (!file) return toast('Choose a photo first.', 'error')
    setBusy(true)
    try {
      const body = new FormData()
      body.append('file', file)
      body.append('visibility', 'PUBLIC')
      const res = await fetch('/api/upload', { method: 'POST', body })
      const json = (await res.json().catch(() => ({}))) as { id?: string; error?: string }
      if (!res.ok || !json.id) return toast(json.error ?? 'Could not upload that photo.', 'error')
      const r = await addStyleImageAction(styleId, json.id, alt)
      if (r.error) return toast(r.error, 'error')
      toast(r.ok ?? 'Photo added.')
      setFile(null)
      router.refresh()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex max-w-xl flex-col gap-3">
      <FileInput name="photo" label="Choose a photo" hint="JPEG, PNG or WebP, up to 10 MB. Shown to everyone." onFiles={(f) => setFile(f[0] ?? null)} />
      <Input label="Describe the photo" name="alt" value={alt} onChange={(e) => setAlt(e.target.value)} maxLength={160} hint="For people using screen readers, e.g. “Groom in the ivory sherwani, front view”." />
      <Button onClick={add} disabled={busy || !file}>
        {busy ? 'Uploading…' : 'Add photo'}
      </Button>
    </div>
  )
}
