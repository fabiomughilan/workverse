/// <reference path="./nakama-runtime.d.ts" />

import {
  matchInit, matchJoinAttempt, matchJoin, matchLeave,
  matchLoop, matchTerminate, matchSignal, MatchState,
} from './match'

const PROFILE_COLLECTION = 'player_profiles'
const PROFILE_KEY = 'profile'

const rpcFindOrCreatePublic: nkruntime.RpcFunction = (_ctx, logger, nk, _payload) => {
  const matches = nk.matchList(10, true, undefined, 0, 100, '*')
  const pub = matches.find((m) => {
    try { return JSON.parse(m.label ?? '{}').public === true } catch { return false }
  })
  if (pub) {
    logger.info(`Reusing public match: ${pub.matchId}`)
    return JSON.stringify({ matchId: pub.matchId })
  }
  const matchId = nk.matchCreate('workverse', {
    name: 'Public Lobby',
    description: 'For making friends and familiarizing yourself with the controls',
    isPublic: 'true',
  })
  logger.info(`Created public match: ${matchId}`)
  return JSON.stringify({ matchId: matchId })
}

const rpcCreateCustomMatch: nkruntime.RpcFunction = (_ctx, logger, nk, payload) => {
  if (!payload) throw new Error('Missing payload')
  const data = JSON.parse(payload) as { name: string; description: string; password?: string }
  const params: Record<string, string> = { name: data.name, description: data.description, isPublic: 'false' }
  if (data.password) params.password = nk.bcryptHash(data.password)
  const matchId = nk.matchCreate('workverse', params)
  logger.info(`Created custom match: ${matchId}`)
  return JSON.stringify({ matchId: matchId })
}

const rpcListCustomMatches: nkruntime.RpcFunction = (_ctx, _logger, nk, _payload) => {
  const matches = nk.matchList(10, true, undefined, 0, 100, '*')
  const custom = matches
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

const rpcSaveProfile: nkruntime.RpcFunction = (ctx, logger, nk, payload) => {
  if (!payload) throw new Error('Missing payload')
  const profile = JSON.parse(payload) as { name?: string; jobTitle?: string; avatarKey?: string }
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
  initializer.registerRpc('save_profile', rpcSaveProfile)
  initializer.registerRpc('load_profile', rpcLoadProfile)

  logger.info('Workverse Nakama module loaded')
}

// @ts-ignore
globalThis['InitModule'] = InitModule
