// POST one file (multipart field "file"). Customers' uploads are always private; staff may mark
// theirs public (catalogue photos) and may upload short MP4 clips.
import type { NextRequest } from 'next/server'
import { hit } from '@/lib/auth/rate-limit'
import { viewerFromRequest } from '@/lib/auth/request'
import { MAX_UPLOAD_BYTES, UploadError, fileUrl, saveUpload } from '@/lib/files'

export async function POST(request: NextRequest) {
  const { customer, staff } = await viewerFromRequest(request)
  if (!customer && !staff) return Response.json({ error: 'Please sign in to upload.' }, { status: 401 })

  const who = staff ? `staff:${staff.id}` : `customer:${customer!.id}`
  if (!(await hit(`upload:${who}`, 30, 3600))) {
    return Response.json({ error: 'Too many uploads. Please try again in an hour.' }, { status: 429 })
  }
  // The whole form is read into memory below, so its size must be known (and small) first. Browsers
  // always say it; a request that doesn't (sent in chunks) could be any size.
  const declared = request.headers.get('content-length')
  if (declared === null || !/^\d{1,12}$/.test(declared.trim())) {
    return Response.json({ error: 'The upload did not say how big it is. Please try again.', code: 'LENGTH_REQUIRED' }, { status: 411 })
  }
  if (Number(declared) > MAX_UPLOAD_BYTES + 64 * 1024) {
    return Response.json({ error: 'Files can be up to 10 MB.', code: 'TOO_LARGE' }, { status: 413 })
  }

  const form = await request.formData()
  const file = form.get('file')
  if (!(file instanceof File)) return Response.json({ error: 'No file was sent.' }, { status: 400 })

  try {
    const row = await saveUpload(new Uint8Array(await file.arrayBuffer()), {
      filename: file.name,
      visibility: staff && form.get('visibility') === 'PUBLIC' ? 'PUBLIC' : 'PRIVATE',
      allow: staff ? 'image+video' : 'image',
      customerId: staff ? undefined : customer!.id,
      staffId: staff?.id,
    })
    return Response.json({ id: row.id, url: fileUrl(row) })
  } catch (e) {
    if (e instanceof UploadError) {
      return Response.json({ error: e.message, code: e.code }, { status: e.code === 'TOO_LARGE' ? 413 : 415 })
    }
    throw e
  }
}
