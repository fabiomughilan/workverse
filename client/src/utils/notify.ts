import store from '../stores'
import { ChatItem, mentionsMe, setActiveConversation } from '../stores/MessagesStore'
import { plainText } from './formatting'

const NOT_NOW_KEY = 'workverse_no_notifications'

// Phones only allow these for installed apps, so they are not offered there.
export function canAskToNotify(): boolean {
  return 'Notification' in window && Notification.permission === 'default' && window.matchMedia('(hover: hover)').matches && !localStorage.getItem(NOT_NOW_KEY)
}

export function dontAskToNotify() {
  localStorage.setItem(NOT_NOW_KEY, '1')
}

// Shows a direct message, or one that mentions me, while the browser tab is in the background.
export function notifyMessage(channelId: string, item: ChatItem, myUserId: string, myName: string) {
  if (!document.hidden || item.senderId === myUserId) return
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  const { channelKeys, conversations } = store.getState().messages
  const conversation = conversations[channelKeys[channelId]]
  if (!conversation || (conversation.kind !== 'dm' && !mentionsMe(item.text, myName))) return
  try {
    const title = conversation.kind === 'dm' ? item.name : `${item.name} in #${conversation.title}`
    const shown = new Notification(title, { body: plainText(item.text), tag: item.id, icon: '/favicon.ico' })
    shown.onclick = () => {
      window.focus()
      store.dispatch(setActiveConversation(conversation.key))
      shown.close()
    }
  } catch {
    // Some browsers list the feature but do not let a page use it.
  }
}
