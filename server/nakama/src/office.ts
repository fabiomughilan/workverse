/// <reference path="./nakama-runtime.d.ts" />

import { SYSTEM_USER } from './teams'
import type { OfficePerson } from './match'

// The shared office each team is using: { matchId }. Nakama lists a new match up to a second late, so
// two people who joined together each got an office of their own. This record is right at once.
export const OFFICE_COLLECTION = 'team_office'

export function currentOffice(nk: nkruntime.Nakama, teamId: string): { match: nkruntime.Match | null; version: string } {
  const res = nk.storageRead([{ collection: OFFICE_COLLECTION, key: teamId, userId: SYSTEM_USER }])
  // Version * saves only if there is no record yet.
  if (!res || res.length === 0) return { match: null, version: '*' }
  let match: nkruntime.Match | null = null
  try { match = nk.matchGet(res[0].value.matchId) } catch { /* It has closed. */ }
  return { match, version: res[0].version }
}

export function peopleIn(nk: nkruntime.Nakama, matchId: string): OfficePerson[] {
  return JSON.parse(nk.matchSignal(matchId, '') || '[]') as OfficePerson[]
}
