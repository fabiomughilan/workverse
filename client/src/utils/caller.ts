import store from '../stores'
import type { Caller } from '../stores/CallStore'
import { sanitizeId } from '../util'

// The person in the office behind a call. Calls are named after user ids, with only letters and digits.
export function callerOf(callId: string): Caller | null {
  const { playerNameMap, playerUserIdMap } = store.getState().user
  const session = Object.keys(playerUserIdMap).find((id) => playerUserIdMap[id].replace(/[^0-9a-z]/gi, 'G') === callId)
  return session ? { userId: playerUserIdMap[session], name: playerNameMap.get(sanitizeId(session)) || 'Someone' } : null
}
