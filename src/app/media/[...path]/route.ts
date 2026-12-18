// Public files (catalogue photos, gallery). Looked up in the database by key, so private files and
// paths like ../../.env can never be served from here.
import { readFile } from 'node:fs/promises'
import type { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { storagePath } from '@/lib/files'

const KEY = /^\d{4}\/\d{2}\/[a-f0-9]+\.(webp|mp4)$/

export async function GET(_request: NextRequest, ctx: RouteContext<'/media/[...path]'>) {
  const { path: parts } = await ctx.params
  const key = parts.join('/')
  if (!KEY.test(key)) return new Response('Not found', { status: 404 })

  const file = await db.file.findUnique({ where: { key } })
  if (!file || file.visibility !== 'PUBLIC') return new Response('Not found', { status: 404 })
  const data = await readFile(storagePath(file)).catch(() => null)
  if (!data) return new Response('Not found', { status: 404 })

  return new Response(new Uint8Array(data), {
    headers: {
      'Content-Type': file.mime,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
