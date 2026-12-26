// Uploaded photos and videos. The real type is read from the file's first bytes (not its name),
// photos are re-saved as WebP (max 2000 px) which drops all metadata such as GPS location, and
// files live in storage/public or storage/private.
import { randomBytes } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import type { File as FileRow, StaffRole, Visibility } from '@/generated/prisma/client'
import { db } from '@/lib/db'

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

export class UploadError extends Error {
  constructor(
    public readonly code: 'UNSUPPORTED_TYPE' | 'TOO_LARGE' | 'EMPTY',
    message: string,
  ) {
    super(message)
    this.name = 'UploadError'
  }
}

type Kind = 'jpeg' | 'png' | 'webp' | 'mp4'

/** The file type from its first bytes, or null when it is none we accept. */
export function sniff(b: Uint8Array): Kind | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to))
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg'
  if (b.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v)) return 'png'
  if (b.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'webp'
  if (b.length >= 12 && ascii(4, 8) === 'ftyp') return 'mp4'
  return null
}

export function storageRoot(): string {
  return process.env.STORAGE_DIR ?? path.join(process.cwd(), 'storage')
}

/** Where a file is on disk. */
export function storagePath(file: Pick<FileRow, 'visibility' | 'key'>): string {
  // Uploads are data, not code: the ignore comment stops the build from tracing the whole project.
  return path.join(/*turbopackIgnore: true*/ storageRoot(), file.visibility.toLowerCase(), ...file.key.split('/'))
}

/** Where the browser gets it: public files from /media, private ones through a checked route. */
export function fileUrl(file: Pick<FileRow, 'id' | 'visibility' | 'key'>): string {
  return file.visibility === 'PUBLIC' ? `/media/${file.key}` : `/api/files/${file.id}`
}

/**
 * A stored file as a response, answering a byte-range request ("Range: bytes=0-1023") with just
 * that part (206). Safari only plays a video from a server that does this. Several ranges at once
 * get the whole file (allowed), and a range past the end gets 416.
 */
export function fileResponse(request: Request, data: Uint8Array<ArrayBuffer>, headers: Record<string, string>): Response {
  const size = data.length
  const base = { ...headers, 'Accept-Ranges': 'bytes' }
  const match = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range')?.trim() ?? '')
  if (!match || (match[1] === '' && match[2] === '')) {
    return new Response(data, { headers: { ...base, 'Content-Length': String(size) } })
  }
  const [start, end] =
    match[1] === ''
      ? [Math.max(0, size - Number(match[2])), size - 1] // the last N bytes
      : [Number(match[1]), match[2] === '' ? size - 1 : Math.min(Number(match[2]), size - 1)]
  if (start > end || start >= size) {
    return new Response(null, { status: 416, headers: { ...base, 'Content-Range': `bytes */${size}` } })
  }
  return new Response(data.subarray(start, end + 1), {
    status: 206,
    headers: { ...base, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1) },
  })
}

export type MediaKind = 'image' | 'video'

/** Stage media can be photos or short clips: pages show a clip as a video, not as a broken image. */
export function mediaOf(file: Pick<FileRow, 'id' | 'visibility' | 'key' | 'mime'>): { url: string; kind: MediaKind } {
  return { url: fileUrl(file), kind: file.mime.startsWith('video/') ? 'video' : 'image' }
}

export async function saveUpload(
  bytes: Uint8Array,
  meta: {
    filename: string
    visibility: Visibility
    customerId?: string
    staffId?: string
    /** Staff may also upload short MP4 clips (stage videos). */
    allow: 'image' | 'image+video'
  },
): Promise<FileRow> {
  if (bytes.length === 0) throw new UploadError('EMPTY', 'The file is empty.')
  if (bytes.length > MAX_UPLOAD_BYTES) throw new UploadError('TOO_LARGE', 'Files can be up to 10 MB.')
  const kind = sniff(bytes)
  if (!kind || (kind === 'mp4' && meta.allow !== 'image+video')) {
    throw new UploadError(
      'UNSUPPORTED_TYPE',
      meta.allow === 'image+video' ? 'Use a JPG, PNG or WebP photo, or an MP4 video.' : 'Use a JPG, PNG or WebP photo.',
    )
  }

  let data: Buffer
  let mime: string
  let ext: string
  let width: number | undefined
  let height: number | undefined
  if (kind === 'mp4') {
    data = Buffer.from(bytes)
    mime = 'video/mp4'
    ext = 'mp4'
  } else {
    try {
      // rotate() applies the camera's orientation before the metadata is dropped.
      const out = await sharp(bytes)
        .rotate()
        .resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer({ resolveWithObject: true })
      data = out.data
      width = out.info.width
      height = out.info.height
    } catch {
      throw new UploadError('UNSUPPORTED_TYPE', 'This photo could not be read. Try another one.')
    }
    mime = 'image/webp'
    ext = 'webp'
  }

  const now = new Date()
  const key = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${randomBytes(12).toString('hex')}.${ext}`
  const target = storagePath({ visibility: meta.visibility, key })
  await mkdir(path.dirname(target), { recursive: true })
  await writeFile(target, data)

  return db.file.create({
    data: {
      key,
      visibility: meta.visibility,
      mime,
      size: data.length,
      width,
      height,
      customerId: meta.customerId,
      staffId: meta.staffId,
    },
  })
}

/** Public files: anyone. Private files: their customer, or any staff member (tailors need them). */
export function canReadFile(
  file: Pick<FileRow, 'visibility' | 'customerId'>,
  viewer: { customerId?: string; staffRole?: StaffRole },
): boolean {
  if (file.visibility === 'PUBLIC') return true
  if (viewer.staffRole) return true
  return Boolean(viewer.customerId && file.customerId === viewer.customerId)
}
