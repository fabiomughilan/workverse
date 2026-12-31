/// <reference path="./nakama-runtime.d.ts" />

// Desks people have claimed in their team's office. A team has one record, { desks: { deskId: userId } },
// so two people can never hold the same desk. Everyone has at most one desk in a team.
// The client names desks: the map, then the seat's place on it or its number in the Studio.

import { memberKey, PROFILE_COLLECTION, PROFILE_KEY, SYSTEM_USER, TEAM_MEMBER_COLLECTION } from './teams'

const DESK_COLLECTION = 'team_desks'
const DESK_ID = /^[a-z_]{1,30}:\d{1,6}(,\d{1,6})?$/
const SAVE_TRIES = 3

export interface DeskOwner { userId: string; name: string }
export type Desks = Record<string, DeskOwner>

export function isDeskId(v: unknown): v is string {
  return typeof v === 'string' && DESK_ID.test(v)
}

function readRecord(nk: nkruntime.Nakama, teamId: string): { desks: Record<string, string>; version: string } {
  const res = nk.storageRead([{ collection: DESK_COLLECTION, key: teamId, userId: SYSTEM_USER }])
  // Version * saves only if there is no record yet.
  return res && res.length > 0 ? { desks: res[0].value.desks ?? {}, version: res[0].version } : { desks: {}, version: '*' }
}

// Who has which desk. The desks of people who left the team are free again.
function withOwners(nk: nkruntime.Nakama, teamId: string, desks: Record<string, string>): Desks {
  const userIds = Object.values(desks)
  if (!userIds.length) return {}
  const members = nk.storageRead(userIds.map((id) => ({ collection: TEAM_MEMBER_COLLECTION, key: memberKey(teamId, id), userId: SYSTEM_USER })))
  const profiles = nk.storageRead(userIds.map((id) => ({ collection: PROFILE_COLLECTION, key: PROFILE_KEY, userId: id })))
  const out: Desks = {}
  for (const deskId of Object.keys(desks)) {
    const userId = desks[deskId]
    if (!members.some((m) => m.value.userId === userId)) continue
    const profile = profiles.find((p) => p.userId === userId)
    out[deskId] = { userId: userId, name: profile?.value.name || 'Someone' }
  }
  return out
}

export function readDesks(nk: nkruntime.Nakama, teamId: string): Desks {
  return withOwners(nk, teamId, readRecord(nk, teamId).desks)
}

// Gives this person the desk in place of any they had, or no desk for null. A desk that is someone
// else's stays theirs. Returns who has which desk now.
export function changeDesk(nk: nkruntime.Nakama, teamId: string, userId: string, deskId: string | null): Desks {
  for (let attempt = 1; ; attempt++) {
    const { desks, version } = readRecord(nk, teamId)
    const current = withOwners(nk, teamId, desks)
    if (deskId && current[deskId]) return current

    const next: Record<string, string> = {}
    for (const id of Object.keys(current)) if (current[id].userId !== userId) next[id] = current[id].userId
    if (deskId) next[deskId] = userId
    try {
      nk.storageWrite([{ collection: DESK_COLLECTION, key: teamId, userId: SYSTEM_USER, value: { desks: next }, version: version, permissionRead: 0, permissionWrite: 0 }])
      return withOwners(nk, teamId, next)
    } catch (e) {
      // Another office of this team saved a desk in between, so look again.
      if (attempt === SAVE_TRIES) throw e
    }
  }
}
