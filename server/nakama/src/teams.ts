/// <reference path="./nakama-runtime.d.ts" />

// Teams group people into their own office, channels, meetings, and rooms.
// Team records, invite codes, and memberships are stored under a system user
// so every server RPC can read and update them. Only the RPCs below write them.

export const SYSTEM_USER = '00000000-0000-0000-0000-000000000000'
import { DEFAULT_MAP_ID, isMapId } from './maps'

export const TEAM_COLLECTION = 'teams'
export const TEAM_CODE_COLLECTION = 'team_codes'
export const TEAM_MEMBER_COLLECTION = 'team_members'
export const PROFILE_COLLECTION = 'player_profiles'
export const PROFILE_KEY = 'profile'
const MAX_PAGES = 20

export type TeamRole = 'owner' | 'admin' | 'member'

export interface TeamRecord {
  id: string
  name: string
  inviteCode: string
  createdBy: string
  createdAt: number
  // Map template for the team's office. Missing on teams created before templates.
  mapId?: string
}

export interface MemberRecord {
  teamId: string
  userId: string
  role: TeamRole
  joinedAt: number
  // Set by the team's owner or admins. Shown in the team directory.
  jobTitle?: string
  // userId of this person's manager. Empty or missing when they have none.
  managerId?: string
}

const MAX_TITLE_LENGTH = 80
const MAX_HIERARCHY_DEPTH = 50

// Members see the invite code only if they can invite (owner or admin).
function forRole(team: TeamRecord, role: TeamRole) {
  return role === 'member' ? { ...team, inviteCode: '' } : team
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function newCode(): string {
  let code = ''
  for (let i = 0; i < 8; i++) code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]
  return code
}

export function memberKey(teamId: string, userId: string) {
  return `${teamId}:${userId}`
}

export function readTeam(nk: nkruntime.Nakama, teamId: string): TeamRecord | null {
  const res = nk.storageRead([{ collection: TEAM_COLLECTION, key: teamId, userId: SYSTEM_USER }])
  return res && res.length > 0 ? (res[0].value as TeamRecord) : null
}

export function readMembership(nk: nkruntime.Nakama, teamId: string, userId: string): MemberRecord | null {
  const res = nk.storageRead([{ collection: TEAM_MEMBER_COLLECTION, key: memberKey(teamId, userId), userId: SYSTEM_USER }])
  return res && res.length > 0 ? (res[0].value as MemberRecord) : null
}

// Throws unless the user is a member of the team. Returns the membership.
export function requireMember(nk: nkruntime.Nakama, teamId: string, userId: string): MemberRecord {
  if (!teamId) throw new Error('Choose a team first')
  const membership = readMembership(nk, teamId, userId)
  if (!membership) throw new Error('You are not a member of this team')
  return membership
}

export function requireRole(nk: nkruntime.Nakama, teamId: string, userId: string, roles: TeamRole[]): MemberRecord {
  const membership = requireMember(nk, teamId, userId)
  if (!roles.includes(membership.role)) throw new Error('Your team role does not allow this')
  return membership
}

export function listMembers(nk: nkruntime.Nakama, teamId: string): MemberRecord[] {
  const out: MemberRecord[] = []
  let cursor: string | undefined = undefined
  for (let page = 0; page < MAX_PAGES; page++) {
    const res: { objects: nkruntime.StorageObject[]; cursor?: string } = cursor
      ? nk.storageList(null as any, TEAM_MEMBER_COLLECTION, 100, cursor)
      : nk.storageList(null as any, TEAM_MEMBER_COLLECTION, 100)
    for (const obj of res.objects) {
      const m = obj.value as MemberRecord
      if (m.teamId === teamId) out.push(m)
    }
    if (!res.cursor) break
    cursor = res.cursor
  }
  return out
}

function readProfile(nk: nkruntime.Nakama, userId: string): { name?: string; photo?: string } {
  const res = nk.storageRead([{ collection: PROFILE_COLLECTION, key: PROFILE_KEY, userId }])
  return res && res.length > 0 ? (res[0].value as { name?: string; photo?: string }) : {}
}

function displayName(nk: nkruntime.Nakama, userId: string): string {
  return readProfile(nk, userId).name || 'Someone'
}

function writeTeam(nk: nkruntime.Nakama, team: TeamRecord) {
  nk.storageWrite([{ collection: TEAM_COLLECTION, key: team.id, userId: SYSTEM_USER, value: team, permissionRead: 2, permissionWrite: 0 }])
}

function writeMembership(nk: nkruntime.Nakama, m: MemberRecord) {
  nk.storageWrite([{ collection: TEAM_MEMBER_COLLECTION, key: memberKey(m.teamId, m.userId), userId: SYSTEM_USER, value: m, permissionRead: 2, permissionWrite: 0 }])
}

// Each user's team ids live in one record, so sign-in reads one key instead of
// scanning every membership. A user with no record yet gets one built from their
// existing memberships the first time it is needed.
const USER_TEAMS_COLLECTION = 'user_teams'

function writeUserTeamIds(nk: nkruntime.Nakama, userId: string, teamIds: string[]) {
  nk.storageWrite([{ collection: USER_TEAMS_COLLECTION, key: userId, userId: SYSTEM_USER, value: { teamIds }, permissionRead: 0, permissionWrite: 0 }])
}

function scanMembershipsOf(nk: nkruntime.Nakama, userId: string): MemberRecord[] {
  const out: MemberRecord[] = []
  let cursor: string | undefined = undefined
  for (let page = 0; page < MAX_PAGES; page++) {
    const res: { objects: nkruntime.StorageObject[]; cursor?: string } = cursor
      ? nk.storageList(null as any, TEAM_MEMBER_COLLECTION, 100, cursor)
      : nk.storageList(null as any, TEAM_MEMBER_COLLECTION, 100)
    for (const obj of res.objects) {
      const m = obj.value as MemberRecord
      if (m.userId === userId) out.push(m)
    }
    if (!res.cursor) break
    cursor = res.cursor
  }
  return out
}

function readUserTeamIds(nk: nkruntime.Nakama, userId: string): string[] {
  const res = nk.storageRead([{ collection: USER_TEAMS_COLLECTION, key: userId, userId: SYSTEM_USER }])
  if (res && res.length > 0) return (res[0].value?.teamIds as string[]) ?? []
  const teamIds = scanMembershipsOf(nk, userId).map((m) => m.teamId)
  writeUserTeamIds(nk, userId, teamIds)
  return teamIds
}

function addUserTeam(nk: nkruntime.Nakama, userId: string, teamId: string) {
  const ids = readUserTeamIds(nk, userId)
  if (!ids.includes(teamId)) writeUserTeamIds(nk, userId, [...ids, teamId])
}

function removeUserTeam(nk: nkruntime.Nakama, userId: string, teamId: string) {
  const ids = readUserTeamIds(nk, userId)
  writeUserTeamIds(nk, userId, ids.filter((id) => id !== teamId))
}

function writeCode(nk: nkruntime.Nakama, code: string, teamId: string) {
  nk.storageWrite([{ collection: TEAM_CODE_COLLECTION, key: code, userId: SYSTEM_USER, value: { teamId }, permissionRead: 2, permissionWrite: 0 }])
}

function readCodeTeam(nk: nkruntime.Nakama, code: string): string | null {
  const res = nk.storageRead([{ collection: TEAM_CODE_COLLECTION, key: code, userId: SYSTEM_USER }])
  return res && res.length > 0 ? (res[0].value?.teamId as string) : null
}

function parse<T>(payload: string | undefined): T {
  if (!payload) throw new Error('Missing payload')
  return JSON.parse(payload) as T
}

export const rpcCreateTeam: nkruntime.RpcFunction = (ctx, logger, nk, payload) => {
  const data = parse<{ name?: string; mapId?: string }>(payload)
  const name = (data.name ?? '').trim()
  if (!name || name.length > 60) throw new Error('Team name must be 1 to 60 characters')
  if (data.mapId !== undefined && !isMapId(data.mapId)) throw new Error('Unknown map')

  const team: TeamRecord = {
    id: nk.uuidv4(),
    name,
    inviteCode: newCode(),
    createdBy: ctx.userId,
    createdAt: Date.now(),
    mapId: data.mapId ?? DEFAULT_MAP_ID,
  }
  writeTeam(nk, team)
  writeCode(nk, team.inviteCode, team.id)
  writeMembership(nk, { teamId: team.id, userId: ctx.userId, role: 'owner', joinedAt: Date.now() })
  addUserTeam(nk, ctx.userId, team.id)
  logger.info(`Created team ${team.id} for user ${ctx.userId}`)
  return JSON.stringify({ team, role: 'owner' })
}

export const rpcListMyTeams: nkruntime.RpcFunction = (ctx, _logger, nk, _payload) => {
  const teamIds = readUserTeamIds(nk, ctx.userId)
  const teams = teamIds
    .map((teamId) => {
      // The index can briefly hold a team the user has left, so check the membership.
      const membership = readMembership(nk, teamId, ctx.userId)
      const team = membership ? readTeam(nk, teamId) : null
      return team && membership ? { team: forRole(team, membership.role), role: membership.role } : null
    })
    .filter((t): t is { team: TeamRecord; role: TeamRole } => t !== null)
    .sort((a, b) => a.team.name.localeCompare(b.team.name))
  return JSON.stringify(teams)
}

export const rpcJoinTeam: nkruntime.RpcFunction = (ctx, _logger, nk, payload) => {
  const data = parse<{ code?: string }>(payload)
  const code = (data.code ?? '').trim().toUpperCase()
  const teamId = code ? readCodeTeam(nk, code) : null
  const team = teamId ? readTeam(nk, teamId) : null
  if (!team) throw new Error('That invite code is not valid')

  const existing = readMembership(nk, team.id, ctx.userId)
  const role: TeamRole = existing ? existing.role : 'member'
  if (!existing) {
    writeMembership(nk, { teamId: team.id, userId: ctx.userId, role, joinedAt: Date.now() })
    addUserTeam(nk, ctx.userId, team.id)
  }
  return JSON.stringify({ team: forRole(team, role), role })
}

export const rpcListTeamMembers: nkruntime.RpcFunction = (ctx, _logger, nk, payload) => {
  const { teamId } = parse<{ teamId?: string }>(payload)
  requireMember(nk, teamId ?? '', ctx.userId)
  const rows = listMembers(nk, teamId!).map((m) => {
    const profile = readProfile(nk, m.userId)
    return {
      userId: m.userId,
      role: m.role,
      name: profile.name || 'Someone',
      photo: profile.photo ?? '',
      jobTitle: m.jobTitle ?? '',
      managerId: m.managerId ?? '',
    }
  })
  const names = new Map(rows.map((r) => [r.userId, r.name]))
  const members = rows.map((r) => ({ ...r, managerName: r.managerId ? names.get(r.managerId) ?? '' : '' }))
  const order: Record<TeamRole, number> = { owner: 0, admin: 1, member: 2 }
  members.sort((a, b) => order[a.role] - order[b.role] || a.name.localeCompare(b.name))
  return JSON.stringify(members)
}

// Owners and admins set each member's job title and manager. Members cannot change their own.
export const rpcUpdateMemberDetails: nkruntime.RpcFunction = (ctx, _logger, nk, payload) => {
  const data = parse<{ teamId?: string; userId?: string; jobTitle?: string; managerId?: string }>(payload)
  if (!data.teamId || !data.userId) throw new Error('Missing team or member')
  requireRole(nk, data.teamId, ctx.userId, ['owner', 'admin'])
  const target = readMembership(nk, data.teamId, data.userId)
  if (!target) throw new Error('That person is not in this team')

  const title = (data.jobTitle ?? target.jobTitle ?? '').trim()
  if (title.length > MAX_TITLE_LENGTH) throw new Error('Job title must be 80 characters or fewer')

  let manager = target.managerId ?? ''
  if (data.managerId !== undefined) {
    manager = data.managerId.trim()
    if (manager === data.userId) throw new Error('Someone cannot manage themselves')
    if (manager) {
      if (!readMembership(nk, data.teamId, manager)) throw new Error('The manager must be in this team')
      // Refuse a chain that loops back to the person being changed.
      let current: string | undefined = manager
      for (let step = 0; current && step < MAX_HIERARCHY_DEPTH; step++) {
        if (current === data.userId) throw new Error('That would make a reporting loop')
        current = readMembership(nk, data.teamId, current)?.managerId
      }
    }
  }

  writeMembership(nk, { ...target, jobTitle: title, managerId: manager || undefined })
  return JSON.stringify({ success: true })
}

export const rpcSetMemberRole: nkruntime.RpcFunction = (ctx, _logger, nk, payload) => {
  const { teamId, userId, role } = parse<{ teamId?: string; userId?: string; role?: string }>(payload)
  if (!teamId || !userId) throw new Error('Missing team or member')
  if (role !== 'admin' && role !== 'member') throw new Error('Role must be admin or member')
  requireRole(nk, teamId, ctx.userId, ['owner'])
  const target = readMembership(nk, teamId, userId)
  if (!target) throw new Error('That person is not in this team')
  if (target.role === 'owner') throw new Error('The owner’s role cannot be changed')
  writeMembership(nk, { ...target, role })
  return JSON.stringify({ success: true })
}

export const rpcRemoveMember: nkruntime.RpcFunction = (ctx, _logger, nk, payload) => {
  const { teamId, userId } = parse<{ teamId?: string; userId?: string }>(payload)
  if (!teamId || !userId) throw new Error('Missing team or member')
  const caller = requireRole(nk, teamId, ctx.userId, ['owner', 'admin'])
  const target = readMembership(nk, teamId, userId)
  if (!target) throw new Error('That person is not in this team')
  if (target.role === 'owner') throw new Error('The owner cannot be removed')
  // Admins can remove members only. The owner can remove admins too.
  if (caller.role === 'admin' && target.role === 'admin') throw new Error('Only the owner can remove an admin')
  nk.storageDelete([{ collection: TEAM_MEMBER_COLLECTION, key: memberKey(teamId, userId), userId: SYSTEM_USER }])
  removeUserTeam(nk, userId, teamId)
  // People who reported to the removed member now have no manager.
  for (const report of listMembers(nk, teamId)) {
    if (report.managerId === userId) writeMembership(nk, { ...report, managerId: undefined })
  }
  return JSON.stringify({ success: true })
}

// Owners and admins can change the team's map.
// The map a new room for this team should use.
export function mapIdOfTeam(nk: nkruntime.Nakama, teamId: string): string {
  const team = readTeam(nk, teamId)
  return team && isMapId(team.mapId) ? team.mapId : DEFAULT_MAP_ID
}

export const rpcSetTeamMap: nkruntime.RpcFunction = (ctx, _logger, nk, payload) => {
  const { teamId, mapId } = parse<{ teamId?: string; mapId?: string }>(payload)
  requireRole(nk, teamId ?? '', ctx.userId, ['owner', 'admin'])
  if (!isMapId(mapId)) throw new Error('Unknown map')
  const team = readTeam(nk, teamId!)
  if (!team) throw new Error('Team not found')
  const updated = { ...team, mapId }
  writeTeam(nk, updated)
  return JSON.stringify(updated)
}

export const rpcResetInviteCode: nkruntime.RpcFunction = (ctx, _logger, nk, payload) => {
  const { teamId } = parse<{ teamId?: string }>(payload)
  requireRole(nk, teamId ?? '', ctx.userId, ['owner', 'admin'])
  const team = readTeam(nk, teamId!)
  if (!team) throw new Error('Team not found')
  nk.storageDelete([{ collection: TEAM_CODE_COLLECTION, key: team.inviteCode, userId: SYSTEM_USER }])
  const updated = { ...team, inviteCode: newCode() }
  writeTeam(nk, updated)
  writeCode(nk, updated.inviteCode, updated.id)
  return JSON.stringify(updated)
}
