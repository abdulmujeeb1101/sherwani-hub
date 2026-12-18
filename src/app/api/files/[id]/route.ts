// A private file, shown only to its customer or to staff. Others get "not found" (not "forbidden"),
// so file ids can't be probed.
import { readFile } from 'node:fs/promises'
import type { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { viewerFromRequest } from '@/lib/auth/request'
import { canReadFile, storagePath } from '@/lib/files'

export async function GET(request: NextRequest, ctx: RouteContext<'/api/files/[id]'>) {
  const { id } = await ctx.params
  const [file, viewer] = await Promise.all([db.file.findUnique({ where: { id } }), viewerFromRequest(request)])
  if (!file || !canReadFile(file, { customerId: viewer.customer?.id, staffRole: viewer.staff?.role })) {
    return new Response('Not found', { status: 404 })
  }
  const data = await readFile(storagePath(file)).catch(() => null)
  if (!data) return new Response('Not found', { status: 404 })
  return new Response(new Uint8Array(data), {
    headers: {
      'Content-Type': file.mime,
      'Cache-Control': 'private, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
