/// <reference path="./nakama-runtime.d.ts" />

import {
  matchInit, matchJoinAttempt, matchJoin, matchLeave,
  matchLoop, matchTerminate, matchSignal, MatchState, OfficePerson, PUBLIC_OFFICE_CAP,
} from './match'
import { rpcCreateMeeting, rpcListMeetings, rpcCancelMeeting, rpcJoinMeeting } from './meetings'
import {
  rpcCreateTeam, rpcListMyTeams, rpcJoinTeam, rpcListTeamMembers,
  rpcSetMemberRole, rpcRemoveMember, rpcResetInviteCode, rpcSetTeamMap, rpcUpdateMemberDetails, requireMember, mapIdOfTeam,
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

function matchesForTeam(nk: nkruntime.Nakama, teamId: string) {
  return nk.matchList(10, true, undefined, 0, 100, '*').filter((m) => {
    try { return JSON.parse(m.label ?? '{}').teamId === teamId } catch { return false }
  })
}

const rpcFindOrCreatePublic: nkruntime.RpcFunction = (ctx, logger, nk, payload) => {
  const teamId = teamIdFrom(payload)
  requireMember(nk, teamId, ctx.userId)
  // Reuse a public office that still has room. A full office is skipped, so a new office is created.
  const pub = matchesForTeam(nk, teamId).find((m) => {
    try { return JSON.parse(m.label ?? '{}').public === true && m.size < PUBLIC_OFFICE_CAP } catch { return false }
  })
  if (pub) {
    logger.info(`Reusing public match: ${pub.matchId}`)
    return JSON.stringify({ matchId: pub.matchId })
  }
  const matchId = nk.matchCreate('workverse', {
    name: 'Public Lobby',
    description: 'For making friends and familiarizing yourself with the controls',
    isPublic: 'true',
    teamId: teamId,
    mapId: mapIdOfTeam(nk, teamId),
  })
  logger.info(`Created public match: ${matchId}`)
  return JSON.stringify({ matchId: matchId })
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
