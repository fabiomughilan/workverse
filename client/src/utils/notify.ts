import store from '../stores'
import type { Caller } from '../stores/CallStore'
import { ChatItem, mentionsMe } from '../stores/MessagesStore'
import { plainText } from './formatting'

const NOT_NOW_KEY = 'workverse_no_notifications'
// Whose alerts this browser gets. See services/Alerts.ts.
export const ALERTS_OWNER_KEY = 'workverse_alerts'

const OPEN_LINK = 'workverse-open-link'

// Goes to the chat or call an alert is about, without loading the app again.
export function openLink(url: string) {
  window.dispatchEvent(new CustomEvent(OPEN_LINK, { detail: url }))
}

export function onOpenLink(open: (url: string) => void) {
  const listener = (event: globalThis.Event) => open((event as CustomEvent<string>).detail)
  window.addEventListener(OPEN_LINK, listener)
  return () => window.removeEventListener(OPEN_LINK, listener)
}

export const alertsAreOn = () => store.getState().alert.state === 'on'

// From the page itself, while it is open in the background.
async function show(title: string, body: string, tag: string, url: string) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  const options = { body, tag, renotify: true, icon: '/icon-192.png', data: { url } } as NotificationOptions
  try {
    const worker = await navigator.serviceWorker?.getRegistration('/')
    if (worker) {
      await worker.showNotification(title, options)
      return
    }
    const shown = new Notification(title, options)
    shown.onclick = () => {
      window.focus()
      openLink(url)
      shown.close()
    }
  } catch {
    // Some browsers list the feature but do not let a page use it.
  }
}

// Takes an alert away once you have seen what it is about.
export async function clearAlert(tag: string) {
  const worker = await navigator.serviceWorker?.getRegistration('/').catch(() => undefined)
  const shown = await worker?.getNotifications({ tag }).catch(() => [])
  shown?.forEach((n) => n.close())
}

const linkTo = (what: string) => `/play?team=${store.getState().account.currentTeam?.id ?? ''}&${what}`

export function notifyCall({ userId, name }: Caller) {
  show(`${name} is calling`, 'Click to join the call.', `call:${userId}`, linkTo(`call=${userId}`))
}

// Phones only allow these for installed apps, so they are not offered there.
export function canAskToNotify(): boolean {
  return 'Notification' in window && Notification.permission === 'default' && window.matchMedia('(hover: hover)').matches && !localStorage.getItem(NOT_NOW_KEY)
}

export function dontAskToNotify() {
  localStorage.setItem(NOT_NOW_KEY, '1')
}

// Shows a direct message, or one that mentions me, while the browser tab is in the background.
export function notifyMessage(channelId: string, item: ChatItem, myUserId: string, myName: string) {
  // With alerts on, the server sends one for this message too.
  if (!document.hidden || item.senderId === myUserId || alertsAreOn()) return
  const { channelKeys, conversations } = store.getState().messages
  const conversation = conversations[channelKeys[channelId]]
  if (!conversation || (conversation.kind !== 'dm' && !mentionsMe(item.text, myName))) return
  const title = conversation.kind === 'dm' ? item.name : `${item.name} in #${conversation.title}`
  show(title, plainText(item.text), conversation.key, linkTo(`chat=${encodeURIComponent(conversation.key)}`))
}
