// One office per account in each browser. The office peer's ID is the account ID, and
// PeerJS rejects a second peer with the same ID. Tabs ask each other over a BroadcastChannel
// before joining, so a second tab is told to use the first one.
export const OFFICE_OPEN_ELSEWHERE =
  'Workverse is already open in another tab. Use that tab to join the office, or close it first.'

const CHANNEL_NAME = 'workverse-office'
const REPLY_WAIT_MS = 250

interface ClaimMessage {
  type: 'ping' | 'held'
  userId: string
}

let heldBy: string | null = null
let channel: BroadcastChannel | null = null

function getChannel(): BroadcastChannel | null {
  if (channel) return channel
  if (typeof BroadcastChannel === 'undefined') return null
  const ch = new BroadcastChannel(CHANNEL_NAME)
  ch.onmessage = (event: MessageEvent<ClaimMessage>) => {
    const msg = event.data
    if (msg?.type === 'ping' && heldBy !== null && msg.userId === heldBy) {
      ch.postMessage({ type: 'held', userId: heldBy } satisfies ClaimMessage)
    }
  }
  channel = ch
  return ch
}

// Resolves true when this tab may join the office as userId, false when another tab holds it.
export function claimOffice(userId: string): Promise<boolean> {
  if (heldBy === userId) return Promise.resolve(true)
  const ch = getChannel()
  if (!ch) {
    heldBy = userId
    return Promise.resolve(true)
  }
  return new Promise((resolve) => {
    let taken = false
    const onReply = (event: MessageEvent<ClaimMessage>) => {
      if (event.data?.type === 'held' && event.data.userId === userId) taken = true
    }
    ch.addEventListener('message', onReply)
    ch.postMessage({ type: 'ping', userId } satisfies ClaimMessage)
    setTimeout(() => {
      ch.removeEventListener('message', onReply)
      if (!taken) heldBy = userId
      resolve(!taken)
    }, REPLY_WAIT_MS)
  })
}
