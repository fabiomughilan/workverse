/// <reference path="./nakama-runtime.d.ts" />

// Alerts reach a phone or computer while Workverse is closed there. This file decides who gets one.
// The website's /api/push encrypts and delivers them, which this runtime cannot do.

import { currentOffice, peopleIn } from './office'
import { listMembers, PROFILE_COLLECTION, PROFILE_KEY, readMembership, requireMember, SYSTEM_USER } from './teams'

const DEVICE_COLLECTION = 'alert_devices'
const DEVICE_KEY = 'devices'
const MAX_DEVICES = 10
const MAX_ENDPOINT = 1000
const BROWSER_KEY = /^[A-Za-z0-9_-]{16,200}$/
const SAVE_TRIES = 3

const RING_COLLECTION = 'rings'
// How long one ring can be answered. The caller rings again before it runs out.
const RING_MS = 60000
// After someone accepted, the time they have to come in.
const JOIN_MS = 180000
const RING_GAP_MS = 5000

const SEND_TIMEOUT_MS = 6000
const MESSAGE_TTL_S = 24 * 60 * 60
const RING_TTL_S = 40
const MAX_MENTIONED = 50
const MAX_BODY = 180

const DIRECT = 4
const ROOM = 2
const TEAM_ROOM = /^workverse-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})-(.+)$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

// What the open app is told, as Nakama notifications (client/src/services/Calls.ts).
const RINGING = 101
const RING_OVER = 102
const RING_ANSWERED = 103

interface Device {
  endpoint: string
  p256dh: string
  auth: string
}

interface Ring {
  teamId: string
  roomId: string
  until: number
  lastAt: number
  answered: boolean
}

interface Alert {
  title: string
  body: string
  // A newer alert with the same tag takes the place of the older one.
  tag: string
  url: string
  ring?: boolean
}

function parse<T>(payload: string | undefined): T {
  if (!payload) throw new Error('Missing payload')
  return JSON.parse(payload) as T
}

// ─── Devices ────────────────────────────────────────────────────────────────

function readDevices(nk: nkruntime.Nakama, userIds: string[]) {
  if (userIds.length === 0) return []
  return nk
    .storageRead(userIds.map((userId) => ({ collection: DEVICE_COLLECTION, key: DEVICE_KEY, userId: userId })))
    .map((o) => ({ userId: o.userId, version: o.version, devices: (o.value.devices ?? []) as Device[] }))
}

function changeDevices(nk: nkruntime.Nakama, userId: string, change: (devices: Device[]) => Device[]) {
  for (let attempt = 1; ; attempt++) {
    const found = readDevices(nk, [userId])[0]
    const value = { devices: change(found?.devices ?? []) }
    try {
      nk.storageWrite([{ collection: DEVICE_COLLECTION, key: DEVICE_KEY, userId: userId, value: value, version: found?.version ?? '*', permissionRead: 0, permissionWrite: 0 }])
      return
    } catch (e) {
      // Another device was saved in between, so look again.
      if (attempt === SAVE_TRIES) throw e
    }
  }
}

export const rpcSaveAlertDevice: nkruntime.RpcFunction = (ctx, _logger, nk, payload) => {
  const { endpoint, p256dh, auth } = parse<Partial<Device>>(payload)
  if (typeof endpoint !== 'string' || !endpoint.startsWith('https://') || endpoint.length > MAX_ENDPOINT) throw new Error('This browser cannot get alerts')
  if (!BROWSER_KEY.test(String(p256dh)) || !BROWSER_KEY.test(String(auth))) throw new Error('This browser cannot get alerts')
  const device = { endpoint: endpoint, p256dh: p256dh!, auth: auth! }
  changeDevices(nk, ctx.userId, (devices) => [...devices.filter((d) => d.endpoint !== endpoint), device].slice(-MAX_DEVICES))
  return JSON.stringify({ success: true })
}

export const rpcRemoveAlertDevice: nkruntime.RpcFunction = (ctx, _logger, nk, payload) => {
  const { endpoint } = parse<{ endpoint?: string }>(payload)
  changeDevices(nk, ctx.userId, (devices) => devices.filter((d) => d.endpoint !== endpoint))
  return JSON.stringify({ success: true })
}

// Returns how many devices it was handed to.
function sendAlert(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, userIds: string[], alert: Alert, ttl: number): number {
  const { PUSH_URL: url, PUSH_SECRET: secret } = ctx.env ?? {}
  if (!url || !secret) return 0
  const owners = readDevices(nk, userIds)
  const devices = owners.reduce<Device[]>((all, o) => all.concat(o.devices), [])
  if (devices.length === 0) return 0
  try {
    const res = nk.httpRequest(
      url, 'post', { 'Content-Type': 'application/json', Authorization: `Bearer ${secret}` },
      JSON.stringify({ devices: devices, alert: alert, ttl: ttl }), SEND_TIMEOUT_MS
    )
    if (res.code !== 200) {
      logger.error(`Alerts were not sent: the sender answered ${res.code}`)
      return 0
    }
    const { sent, gone } = JSON.parse(res.body) as { sent: number; gone: string[] }
    for (const o of owners) {
      // Alerts were turned off in that browser, or it was removed.
      if (o.devices.some((d) => gone.includes(d.endpoint))) changeDevices(nk, o.userId, (list) => list.filter((d) => !gone.includes(d.endpoint)))
    }
    return sent
  } catch (e) {
    logger.error(`Alerts were not sent: ${e}`)
    return 0
  }
}

// ─── People ─────────────────────────────────────────────────────────────────

function namesOf(nk: nkruntime.Nakama, userIds: string[]): Record<string, string> {
  const names: Record<string, string> = {}
  if (userIds.length === 0) return names
  for (const o of nk.storageRead(userIds.map((userId) => ({ collection: PROFILE_COLLECTION, key: PROFILE_KEY, userId: userId })))) {
    if (o.value.name) names[o.userId] = o.value.name
  }
  return names
}

// Those who have Do Not Disturb on in the team's office.
function undisturbed(nk: nkruntime.Nakama, teamId: string): string[] {
  try {
    const { match } = currentOffice(nk, teamId)
    return match ? peopleIn(nk, match.matchId).filter((p) => p.status === 'dnd').map((p) => p.userId) : []
  } catch {
    // An office can close while it is being asked.
    return []
  }
}

// ─── Messages ───────────────────────────────────────────────────────────────

// The words without the marks for bold, code and links (client/src/utils/formatting.ts).
function plain(text: string): string {
  const words = text
    .replace(/\[([^\]\n]+)\]\(https?:\/\/[^\s)]+\)/g, '$1')
    .replace(/\*\*|~~|`+/g, '')
    .replace(/(^|\s)_([^_\n]+)_/g, '$1$2')
    .trim()
  const letters = Array.from(words)
  return letters.length > MAX_BODY ? `${letters.slice(0, MAX_BODY).join('')}…` : words
}

// The sender asks for this right after sending. A direct message alerts the other person, and a
// channel message the teammates it mentions.
export const rpcAlertMessage: nkruntime.RpcFunction = (ctx, logger, nk, payload) => {
  const { messageId, teamId = '' } = parse<{ messageId?: string; teamId?: string }>(payload)
  if (!messageId || !UUID.test(messageId)) throw new Error('Choose a message')
  requireMember(nk, teamId, ctx.userId)
  const rows = nk.sqlQuery(
    `SELECT content::TEXT, stream_mode, stream_subject::TEXT, stream_descriptor::TEXT, stream_label
     FROM message WHERE id = $1::UUID AND sender_id = $2::UUID AND create_time > now() - INTERVAL '2 minutes'`,
    [messageId, ctx.userId]
  )
  if (rows.length === 0) return JSON.stringify({ sent: 0 })
  const row = rows[0]
  const text = String((JSON.parse(row.content) as { text?: string }).text ?? '')
  const mode = Number(row.stream_mode)
  const myName = namesOf(nk, [ctx.userId])[ctx.userId] ?? 'Someone'

  let people: string[] = []
  let key = ''
  let title = myName
  if (mode === DIRECT) {
    const other = row.stream_subject === ctx.userId ? row.stream_descriptor : row.stream_subject
    // Only teammates can make each other's phones ring.
    if (other !== ctx.userId && readMembership(nk, teamId, other)) people = [other]
    key = `dm:${ctx.userId}`
  } else if (mode === ROOM) {
    const room = TEAM_ROOM.exec(row.stream_label)
    if (!room || room[1] !== teamId || !text.includes('@')) return JSON.stringify({ sent: 0 })
    const others = listMembers(nk, teamId).map((m) => m.userId).filter((id) => id !== ctx.userId)
    const names = namesOf(nk, others)
    const said = text.toLowerCase()
    people = others.filter((id) => names[id] && said.includes(`@${names[id].toLowerCase()}`)).slice(0, MAX_MENTIONED)
    key = `room:${teamId}:${room[2]}`
    title = `${myName} in #${room[2]}`
  }
  if (people.length > 0) {
    const quiet = undisturbed(nk, teamId)
    people = people.filter((id) => !quiet.includes(id))
  }
  const url = `/play?team=${teamId}&chat=${encodeURIComponent(key)}`
  return JSON.stringify({ sent: sendAlert(ctx, logger, nk, people, { title: title, body: plain(text), tag: key, url: url }, MESSAGE_TTL_S) })
}

// ─── Calls ──────────────────────────────────────────────────────────────────

// Calls run between two people in the same office. Someone who is not there is rung first. They
// answer by coming in, and their app then calls the caller.

const ringKey = (from: string, to: string) => `${from}:${to}`

function readRing(nk: nkruntime.Nakama, from: string, to: string): Ring | null {
  const res = nk.storageRead([{ collection: RING_COLLECTION, key: ringKey(from, to), userId: SYSTEM_USER }])
  const ring = res && res.length > 0 ? (res[0].value as Ring) : null
  return ring && ring.until > Date.now() ? ring : null
}

function writeRing(nk: nkruntime.Nakama, from: string, to: string, ring: Ring) {
  nk.storageWrite([{ collection: RING_COLLECTION, key: ringKey(from, to), userId: SYSTEM_USER, value: ring, permissionRead: 0, permissionWrite: 0 }])
}

// Reaches the app where it is open now, and is lost where it is not.
function tellApp(logger: nkruntime.Logger, nk: nkruntime.Nakama, userId: string, code: number, content: object) {
  try {
    nk.notificationSend(userId, 'call', content, code, null, false)
  } catch (e) {
    logger.warn(`Could not tell ${userId} about a call: ${e}`)
  }
}

function hasAppOpen(nk: nkruntime.Nakama, userId: string): boolean {
  // Everyone who is connected is on their own notification stream.
  return nk.streamUserList({ mode: 0, subject: userId }, true, true).length > 0
}

// Rings someone, or rings them again. The answer says whether it could reach them at all.
export const rpcRingPerson: nkruntime.RpcFunction = (ctx, logger, nk, payload) => {
  const { to = '', teamId = '', roomId = '' } = parse<{ to?: string; teamId?: string; roomId?: string }>(payload)
  requireMember(nk, teamId, ctx.userId)
  if (to === ctx.userId || !UUID.test(to) || !readMembership(nk, teamId, to)) throw new Error('They are not in this team')
  let room: nkruntime.Match | null = null
  try { room = nk.matchGet(roomId) } catch { /* It has closed. */ }
  if (!room || JSON.parse(room.label ?? '{}').teamId !== teamId) throw new Error('Join the office first')
  if (undisturbed(nk, teamId).includes(to)) return JSON.stringify({ quiet: true, reached: false })

  const now = Date.now()
  const before = readRing(nk, ctx.userId, to)
  if (before && now - before.lastAt < RING_GAP_MS) return JSON.stringify({ quiet: false, reached: true })
  writeRing(nk, ctx.userId, to, { teamId: teamId, roomId: roomId, until: Math.max(now + RING_MS, before?.until ?? 0), lastAt: now, answered: before?.answered ?? false })

  const name = namesOf(nk, [ctx.userId])[ctx.userId] ?? 'Someone'
  tellApp(logger, nk, to, RINGING, { from: ctx.userId, name: name })
  const sent = sendAlert(ctx, logger, nk, [to], {
    title: `${name} is calling`, body: 'Tap to join the call.', tag: `call:${ctx.userId}`, url: `/play?team=${teamId}&call=${ctx.userId}`, ring: true,
  }, RING_TTL_S)
  return JSON.stringify({ quiet: false, reached: sent > 0 || hasAppOpen(nk, to) })
}

// The caller stopped ringing: the call has started, they gave up, or nobody came.
export const rpcStopRing: nkruntime.RpcFunction = (ctx, logger, nk, payload) => {
  const { to = '', connected = false } = parse<{ to?: string; connected?: boolean }>(payload)
  const ring = readRing(nk, ctx.userId, to)
  if (!ring) return JSON.stringify({ success: true })
  nk.storageDelete([{ collection: RING_COLLECTION, key: ringKey(ctx.userId, to), userId: SYSTEM_USER }])
  tellApp(logger, nk, to, RING_OVER, { from: ctx.userId })
  if (!connected && !ring.answered) {
    const name = namesOf(nk, [ctx.userId])[ctx.userId] ?? 'Someone'
    sendAlert(ctx, logger, nk, [to], {
      title: `Missed call from ${name}`, body: 'Tap to send a message.', tag: `call:${ctx.userId}`,
      url: `/play?team=${ring.teamId}&chat=${encodeURIComponent(`dm:${ctx.userId}`)}`,
    }, MESSAGE_TTL_S)
  }
  return JSON.stringify({ success: true })
}

// Accepts or declines. Accepting returns where the caller is, or nothing when they stopped waiting.
export const rpcAnswerRing: nkruntime.RpcFunction = (ctx, logger, nk, payload) => {
  const { from = '', accept = false } = parse<{ from?: string; accept?: boolean }>(payload)
  const ring = readRing(nk, from, ctx.userId)
  if (!ring) return JSON.stringify({ over: true })
  requireMember(nk, ring.teamId, ctx.userId)
  if (accept) writeRing(nk, from, ctx.userId, { ...ring, until: Date.now() + JOIN_MS, answered: true })
  else nk.storageDelete([{ collection: RING_COLLECTION, key: ringKey(from, ctx.userId), userId: SYSTEM_USER }])
  tellApp(logger, nk, from, RING_ANSWERED, { from: ctx.userId, accept: accept })
  // Stops the ringing on this person's other devices too.
  tellApp(logger, nk, ctx.userId, RING_OVER, { from: from })
  return JSON.stringify(accept ? { teamId: ring.teamId, roomId: ring.roomId, name: namesOf(nk, [from])[from] ?? 'Someone' } : { over: true })
}
