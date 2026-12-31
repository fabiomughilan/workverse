import store from '../stores'
import { addToast } from '../stores/ToastStore'
import { gameScene } from './people'

export const REACTIONS = [
  { emoji: '👋', name: 'Wave' },
  { emoji: '👍', name: 'Thumbs up' },
  { emoji: '❤️', name: 'Heart' },
  { emoji: '😂', name: 'Laugh' },
  { emoji: '🎉', name: 'Celebrate' },
  { emoji: '👏', name: 'Clap' },
]

export function react(emoji: string) {
  const game = gameScene()
  game.network.addChatMessage(emoji)
  game.myPlayer.updateDialogBubble(emoji)
}

export async function copyInvite() {
  const { roomId } = store.getState().room
  let message = 'Invite link copied'
  try {
    await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}?room=${roomId}`)
  } catch {
    message = 'Could not copy the link. Allow clipboard access and try again.'
  }
  store.dispatch(addToast({ type: 'info', message }))
}

// "Break Room meeting", but "Meeting Room A" says it already.
export const meetingTitle = (room: string) => (/\bmeeting\b/i.test(room) ? room : `${room} meeting`)
