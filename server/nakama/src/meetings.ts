/// <reference path="./nakama-runtime.d.ts" />

import { requireMember, readMembership, mapIdOfTeam } from './teams'

// Scheduled meetings. Each meeting belongs to one team and is stored under its
// creator's user id. Its room (match) is created the first time someone joins.

export const MEETING_COLLECTION = 'meetings'
const PROFILE_COLLECTION = 'player_profiles'
const PROFILE_KEY = 'profile'
const MAX_PAGES = 20

export interface MeetingRecord {
  id: string
  teamId: string
  title: string
  description: string
  startsAt: number
  durationMin: number
  createdBy: string
  createdByName: string
  roomId: string | null
  cancelled: boolean
  createdAt: number
}

function isLive(m: MeetingRecord, now: number): boolean {
  return !m.cancelled && m.startsAt + m.durationMin * 60000 > now
}

function displayName(nk: nkruntime.Nakama, userId: string): string {
  const res = nk.storageRead([{ collection: PROFILE_COLLECTION, key: PROFILE_KEY, userId }])
  return (res && res.length > 0 && res[0].value?.name) || 'Someone'
}

function listPage(nk: nkruntime.Nakama, cursor?: string) {
  return cursor ? nk.storageList(null as any, MEETING_COLLECTION, 100, cursor) : nk.storageList(null as any, MEETING_COLLECTION, 100)
}

// Returns every meeting record across users, paging through storage.
function listAllMeetings(nk: nkruntime.Nakama): MeetingRecord[] {
  const out: MeetingRecord[] = []
  let cursor: string | undefined = undefined
  for (let page = 0; page < MAX_PAGES; page++) {
    const res = listPage(nk, cursor)
    for (const obj of res.objects) out.push(obj.value as MeetingRecord)
    if (!res.cursor) break
    cursor = res.cursor
  }
  return out
}

function findMeeting(nk: nkruntime.Nakama, id: string): { record: MeetingRecord; userId: string } | null {
  let cursor: string | undefined = undefined
  for (let page = 0; page < MAX_PAGES; page++) {
    const res = listPage(nk, cursor)
    for (const obj of res.objects) {
      if (obj.key === id) return { record: obj.value as MeetingRecord, userId: obj.userId }
    }
    if (!res.cursor) break
    cursor = res.cursor
  }
  return null
}

export const rpcCreateMeeting: nkruntime.RpcFunction = (ctx, logger, nk, payload) => {
  if (!payload) throw new Error('Missing payload')
  const data = JSON.parse(payload) as { teamId?: string; title?: string; description?: string; startsAt?: number; durationMin?: number }
  const teamId = data.teamId ?? ''
  requireMember(nk, teamId, ctx.userId)
  const title = (data.title ?? '').trim()
  const durationMin = Number(data.durationMin)
  const startsAt = Number(data.startsAt)
  if (!title || title.length > 80) throw new Error('Title must be 1 to 80 characters')
  if (!Number.isFinite(startsAt)) throw new Error('Invalid start time')
  if (!Number.isFinite(durationMin) || durationMin < 5 || durationMin > 480) throw new Error('Duration must be 5 to 480 minutes')

  const record: MeetingRecord = {
    id: nk.uuidv4(),
    teamId,
    title,
    description: (data.description ?? '').trim().slice(0, 500),
    startsAt,
    durationMin,
    createdBy: ctx.userId,
    createdByName: displayName(nk, ctx.userId),
    roomId: null,
    cancelled: false,
    createdAt: Date.now(),
  }
  nk.storageWrite([{
    collection: MEETING_COLLECTION,
    key: record.id,
    userId: ctx.userId,
    value: record,
    permissionRead: 2,
    permissionWrite: 0,
  }])
  logger.info(`Created meeting ${record.id} for user ${ctx.userId}`)
  return JSON.stringify(record)
}

export const rpcListMeetings: nkruntime.RpcFunction = (ctx, _logger, nk, payload) => {
  const teamId = payload ? (JSON.parse(payload) as { teamId?: string }).teamId ?? '' : ''
  requireMember(nk, teamId, ctx.userId)
  const now = Date.now()
  const live = listAllMeetings(nk).filter((m) => m.teamId === teamId && isLive(m, now))
  live.sort((a, b) => a.startsAt - b.startsAt)
  return JSON.stringify(live)
}

export const rpcCancelMeeting: nkruntime.RpcFunction = (ctx, _logger, nk, payload) => {
  if (!payload) throw new Error('Missing payload')
  const { id } = JSON.parse(payload) as { id?: string }
  const found = id ? findMeeting(nk, id) : null
  if (!found) throw new Error('Meeting not found')
  // The organizer, or an owner or admin of the team, can cancel a meeting.
  if (found.userId !== ctx.userId) {
    const membership = readMembership(nk, found.record.teamId, ctx.userId)
    if (!membership || (membership.role !== 'owner' && membership.role !== 'admin')) {
      throw new Error('Only the organizer or a team admin can cancel this meeting')
    }
  }
  const record = { ...found.record, cancelled: true }
  nk.storageWrite([{
    collection: MEETING_COLLECTION,
    key: record.id,
    userId: found.userId,
    value: record,
    permissionRead: 2,
    permissionWrite: 0,
  }])
  return JSON.stringify(record)
}

export const rpcJoinMeeting: nkruntime.RpcFunction = (ctx, logger, nk, payload) => {
  if (!payload) throw new Error('Missing payload')
  const { id } = JSON.parse(payload) as { id?: string }
  const found = id ? findMeeting(nk, id) : null
  if (!found) throw new Error('Meeting not found')
  if (!isLive(found.record, Date.now())) throw new Error('This meeting has ended or was cancelled')
  requireMember(nk, found.record.teamId, ctx.userId)

  const { record, userId } = found
  if (record.roomId && nk.matchGet(record.roomId)) {
    return JSON.stringify({ roomId: record.roomId, teamId: record.teamId })
  }

  const roomId = nk.matchCreate('workverse', {
    name: record.title,
    description: record.description,
    isPublic: 'false',
    teamId: record.teamId,
    mapId: mapIdOfTeam(nk, record.teamId),
  })
  nk.storageWrite([{
    collection: MEETING_COLLECTION,
    key: record.id,
    userId,
    value: { ...record, roomId },
    permissionRead: 2,
    permissionWrite: 0,
  }])
  logger.info(`Created room ${roomId} for meeting ${record.id}`)
  return JSON.stringify({ roomId, teamId: record.teamId })
}
