/// <reference path="./nakama-runtime.d.ts" />

import {
  matchInit, matchJoinAttempt, matchJoin, matchLeave,
  matchLoop, matchTerminate, matchSignal, MatchState, OfficePerson, PUBLIC_OFFICE_CAP,
} from './match'
import { rpcCreateMeeting, rpcListMeetings, rpcCancelMeeting, rpcJoinMeeting } from './meetings'
import {
  rpcCreateTeam, rpcListMyTeams, rpcJoinTeam, rpcListTeamMembers,
  rpcSetMemberRole, rpcRemoveMember, rpcResetInviteCode, rpcSetTeamMap, rpcUpdateMemberDetails, requireMember, mapIdOfTeam, SYSTEM_USER,
} from './teams'
import { rpcCreateChannel, rpcListChannels, rpcReactToMessage } from './chat'
import { rpcGetTeamLayout, rpcSetTeamLayout } from './teamLayout'

const PROFILE_COLLECTION = 'player_profiles'
const PROFILE_KEY = 'profile'

function teamIdFrom(payload: string | undefined): string {
  if (!payload) throw new Error('Missing payload')
  const data = JSON.parse(payload) as { teamId?: string }
  if (!data.teamId) throw new Error('Choose a team first')
  return data.teamId
}

const MATCHES_READ = 1000

function matchesForTeam(nk: nkruntime.Nakama, teamId: string) {
  // This counts the rooms of every team, so a small limit could leave this team's out.
  return nk.matchList(MATCHES_READ, true, undefined, 0, PUBLIC_OFFICE_CAP, '*').filter((m) => {
    try { return JSON.parse(m.label ?? '{}').teamId === teamId } catch { return false }
  })
}

// The shared office each team is using: { matchId }. Nakama lists a new match up to a second late, so
// two people who joined together each got an office of their own. This record is right at once.
const OFFICE_COLLECTION = 'team_office'
const OFFICE_TRIES = 3

function currentOffice(nk: nkruntime.Nakama, teamId: string): { match: nkruntime.Match | null; version: string } {
  const res = nk.storageRead([{ collection: OFFICE_COLLECTION, key: teamId, userId: SYSTEM_USER }])
  // Version * saves only if there is no record yet.
  if (!res || res.length === 0) return { match: null, version: '*' }
  let match: nkruntime.Match | null = null
  try { match = nk.matchGet(res[0].value.matchId) } catch { /* It has closed. */ }
  return { match, version: res[0].version }
}

const rpcFindOrCreatePublic: nkruntime.RpcFunction = (ctx, logger, nk, payload) => {
  const teamId = teamIdFrom(payload)
  requireMember(nk, teamId, ctx.userId)
  let created = ''
  for (let attempt = 1; ; attempt++) {
    const { match, version } = currentOffice(nk, teamId)
    if (match && match.size < PUBLIC_OFFICE_CAP) {
      logger.info(`Reusing public match: ${match.matchId}`)
      return JSON.stringify({ matchId: match.matchId })
    }
    // Another open office with room, the busiest first. A full office is skipped, so a new one is created.
    const [other] = matchesForTeam(nk, teamId)
      .filter((m) => {
        try { return JSON.parse(m.label ?? '{}').public === true && m.size < PUBLIC_OFFICE_CAP } catch { return false }
      })
      .sort((a, b) => b.size - a.size)
    if (!other && !created) {
      created = nk.matchCreate('workverse', {
        name: 'Public Lobby',
        description: 'For making friends and familiarizing yourself with the controls',
        isPublic: 'true',
        teamId: teamId,
        mapId: mapIdOfTeam(nk, teamId),
      })
      logger.info(`Created public match: ${created}`)
    }
    const matchId = other ? other.matchId : created
    try {
      nk.storageWrite([{ collection: OFFICE_COLLECTION, key: teamId, userId: SYSTEM_USER, value: { matchId }, version, permissionRead: 0, permissionWrite: 0 }])
      return JSON.stringify({ matchId: matchId })
    } catch (e) {
      // A teammate got there first, so look again and join theirs. An office nobody enters closes by itself.
      if (attempt === OFFICE_TRIES) {
        logger.error(`Could not save the office of team ${teamId}: ${e}`)
        return JSON.stringify({ matchId: matchId })
      }
    }
  }
}

const rpcCreateCustomMatch: nkruntime.RpcFunction = (ctx, logger, nk, payload) => {
  if (!payload) throw new Error('Missing payload')
  const data = JSON.parse(payload) as { name: string; description: string; password?: string; teamId?: string }
  const teamId = data.teamId ?? ''
  requireMember(nk, teamId, ctx.userId)
  const params: Record<string, string> = { name: data.name, description: data.description, isPublic: 'false', teamId: teamId, mapId: mapIdOfTeam(nk, teamId) }
  if (data.password) params.password = nk.bcryptHash(data.password)
  const matchId = nk.matchCreate('workverse', params)
  logger.info(`Created custom match: ${matchId}`)
  return JSON.stringify({ matchId: matchId })
}

const rpcListCustomMatches: nkruntime.RpcFunction = (ctx, _logger, nk, payload) => {
  const teamId = teamIdFrom(payload)
  requireMember(nk, teamId, ctx.userId)
  const custom = matchesForTeam(nk, teamId)
    .filter((m) => {
      try { return JSON.parse(m.label ?? '{}').public !== true } catch { return false }
    })
    .map((m) => {
      let meta: any = {}
      try { meta = JSON.parse(m.label ?? '{}') } catch {}
      return { roomId: m.matchId, clients: m.size, metadata: meta }
    })
  return JSON.stringify(custom)
}

// Who is in the team's shared office right now. Rooms people made and meetings stay private.
const rpcListOfficePeople: nkruntime.RpcFunction = (ctx, logger, nk, payload) => {
  const teamId = teamIdFrom(payload)
  requireMember(nk, teamId, ctx.userId)
  const people: OfficePerson[] = []
  for (const m of matchesForTeam(nk, teamId)) {
    try {
      if (JSON.parse(m.label ?? '{}').public !== true) continue
      for (const p of JSON.parse(nk.matchSignal(m.matchId, '') || '[]') as OfficePerson[]) {
        if (!people.some((q) => q.userId === p.userId)) people.push(p)
      }
    } catch (e) {
      // An office can close while it is being asked.
      logger.warn(`Could not read who is in ${m.matchId}: ${e}`)
    }
  }
  return JSON.stringify(people)
}

// A profile photo is a small image as a data URL. Empty removes it.
const MAX_PHOTO_LENGTH = 200000
const PHOTO_PREFIX = /^data:image\/(jpeg|png|webp);base64,/

const rpcSaveProfile: nkruntime.RpcFunction = (ctx, logger, nk, payload) => {
  if (!payload) throw new Error('Missing payload')
  const incoming = JSON.parse(payload) as { name?: string; avatarKey?: string; photo?: string }
  const stored = nk.storageRead([{ collection: PROFILE_COLLECTION, key: PROFILE_KEY, userId: ctx.userId }])
  const existing = (stored && stored.length > 0 ? stored[0].value : {}) as { name?: string; avatarKey?: string; photo?: string }

  if (incoming.photo !== undefined && incoming.photo !== '') {
    if (incoming.photo.length > MAX_PHOTO_LENGTH || !PHOTO_PREFIX.test(incoming.photo)) {
      throw new Error('Choose a smaller JPEG, PNG or WebP picture')
    }
  }
  const photo = incoming.photo === undefined ? existing.photo : incoming.photo
  const profile = {
    name: incoming.name ?? existing.name,
    avatarKey: incoming.avatarKey ?? existing.avatarKey,
    ...(photo ? { photo } : {}),
  }
  nk.storageWrite([{
    collection: PROFILE_COLLECTION,
    key: PROFILE_KEY,
    userId: ctx.userId,
    value: profile,
    permissionRead: 1,
    permissionWrite: 1,
  }])
  logger.info(`Saved profile for user ${ctx.userId}`)
  return JSON.stringify({ success: true })
}

const rpcLoadProfile: nkruntime.RpcFunction = (ctx, _logger, nk, _payload) => {
  const result = nk.storageRead([{
    collection: PROFILE_COLLECTION,
    key: PROFILE_KEY,
    userId: ctx.userId,
  }])
  if (result && result.length > 0) return JSON.stringify(result[0].value)
  return JSON.stringify({})
}

function InitModule(
  _ctx: nkruntime.Context,
  logger: nkruntime.Logger,
  _nk: nkruntime.Nakama,
  initializer: nkruntime.Initializer
): Error | void {
  initializer.registerMatch<MatchState>('workverse', {
    matchInit: matchInit,
    matchJoinAttempt: matchJoinAttempt,
    matchJoin: matchJoin,
    matchLeave: matchLeave,
    matchLoop: matchLoop,
    matchTerminate: matchTerminate,
    matchSignal: matchSignal,
  })

  initializer.registerRpc('find_or_create_public', rpcFindOrCreatePublic)
  initializer.registerRpc('create_custom_match', rpcCreateCustomMatch)
  initializer.registerRpc('list_custom_matches', rpcListCustomMatches)
  initializer.registerRpc('list_office_people', rpcListOfficePeople)
  initializer.registerRpc('save_profile', rpcSaveProfile)
  initializer.registerRpc('load_profile', rpcLoadProfile)
  initializer.registerRpc('create_meeting', rpcCreateMeeting)
  initializer.registerRpc('list_meetings', rpcListMeetings)
  initializer.registerRpc('cancel_meeting', rpcCancelMeeting)
  initializer.registerRpc('join_meeting', rpcJoinMeeting)
  initializer.registerRpc('create_team', rpcCreateTeam)
  initializer.registerRpc('list_my_teams', rpcListMyTeams)
  initializer.registerRpc('join_team', rpcJoinTeam)
  initializer.registerRpc('list_team_members', rpcListTeamMembers)
  initializer.registerRpc('set_member_role', rpcSetMemberRole)
  initializer.registerRpc('update_member_details', rpcUpdateMemberDetails)
  initializer.registerRpc('remove_member', rpcRemoveMember)
  initializer.registerRpc('reset_invite_code', rpcResetInviteCode)
  initializer.registerRpc('set_team_map', rpcSetTeamMap)
  initializer.registerRpc('list_channels', rpcListChannels)
  initializer.registerRpc('create_channel', rpcCreateChannel)
  initializer.registerRpc('react_to_message', rpcReactToMessage)
  initializer.registerRpc('get_team_layout', rpcGetTeamLayout)
  initializer.registerRpc('set_team_layout', rpcSetTeamLayout)

  logger.info('Workverse Nakama module loaded')
}

// @ts-ignore
globalThis['InitModule'] = InitModule
