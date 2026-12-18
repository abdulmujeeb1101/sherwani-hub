// GET: "Download my data" — everything the shop holds about the signed-in customer, as JSON.
import type { NextRequest } from 'next/server'
import { viewerFromRequest } from '@/lib/auth/request'
import { exportMyData } from '@/lib/data/account'

export async function GET(request: NextRequest) {
  const { customer } = await viewerFromRequest(request)
  if (!customer) return Response.json({ error: 'Please sign in.' }, { status: 401 })
  const data = await exportMyData(customer.id)
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': 'attachment; filename="sherwani-hub-my-data.json"',
      'Cache-Control': 'no-store',
    },
  })
}
