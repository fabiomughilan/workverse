// Delivers alerts to phones and computers where Workverse is closed. The office server decides who
// gets one (server/nakama/src/alerts.ts) and calls this, as it cannot encrypt them itself.
//
// PUSH_PRIVATE_KEY signs the alerts. PUSH_SECRET is shared with the office server. Without them
// there are no alerts, and the app does not offer any.
import { createHash, timingSafeEqual } from 'node:crypto'
import { deliver, publicKeyOf } from './_webpush.mjs'

const MAX_DEVICES = 500
const MAX_ALERT = 3000

const digest = (text) => createHash('sha256').update(text).digest()

// The key browsers need to turn alerts on. It is public.
export function GET() {
  const { PUSH_PRIVATE_KEY, PUSH_SECRET } = process.env
  const key = PUSH_PRIVATE_KEY && PUSH_SECRET ? publicKeyOf(PUSH_PRIVATE_KEY).toString('base64url') : ''
  return Response.json({ key }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request) {
  const { PUSH_PRIVATE_KEY, PUSH_SECRET } = process.env
  if (!PUSH_PRIVATE_KEY || !PUSH_SECRET) return new Response(null, { status: 503 })
  const given = request.headers.get('authorization') ?? ''
  if (!timingSafeEqual(digest(given), digest(`Bearer ${PUSH_SECRET}`))) return new Response(null, { status: 401 })

  let devices, text, ttl
  try {
    const body = await request.json()
    devices = body.devices
    text = JSON.stringify(body.alert)
    ttl = Math.max(0, Math.floor(Number(body.ttl) || 0))
  } catch {
    return new Response(null, { status: 400 })
  }
  if (!Array.isArray(devices) || devices.length > MAX_DEVICES || !text || Buffer.byteLength(text) > MAX_ALERT) return new Response(null, { status: 400 })

  // Push services want to know which site is writing to them.
  const site = `https://${request.headers.get('host') ?? new URL(request.url).host}`
  const results = await Promise.all(devices.map((device) => deliver(device, text, { ttl, site, privateKey: PUSH_PRIVATE_KEY })))
  return Response.json({
    sent: results.filter((r) => r === 'sent').length,
    gone: devices.filter((_, i) => results[i] === 'gone').map((d) => d.endpoint),
  })
}
