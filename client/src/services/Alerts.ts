import store from '../stores'
import { AlertState, setAlertState, setAlertsChanging } from '../stores/AlertStore'
import { addToast } from '../stores/ToastStore'
import { ALERTS_OWNER_KEY, openLink } from '../utils/notify'
import type Network from './Network'

const SIGN_OUT_WAIT_MS = 2000

const isIPhone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

function asText(key: ArrayBuffer | null | undefined) {
  const text = String.fromCharCode(...new Uint8Array(key ?? new ArrayBuffer(0)))
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

// Turns alerts on and off for this device. public/sw.js shows them.
export default class Alerts {
  // The key of the site, which the browser asks for. Empty when the site cannot send alerts.
  private key = ''

  constructor(private network: Network) {
    navigator.serviceWorker?.addEventListener('message', (event) => {
      if (event.data?.open) openLink(event.data.open)
    })
  }

  // Finds out what this device can do, and keeps alerts working where they were on.
  async start() {
    store.dispatch(setAlertState(await this.look().catch(() => 'none' as const)))
  }

  private async look(): Promise<AlertState> {
    const possible = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
    if (!possible && (!isIPhone() || isInstalled())) return 'none'
    const response = await fetch('/api/push')
    this.key = ((await response.json()) as { key?: string }).key ?? ''
    if (!this.key) return 'none'
    if (!possible) return 'home-screen'

    const registration = await navigator.serviceWorker.getRegistration('/')
    const subscription = await registration?.pushManager.getSubscription()
    const mine = localStorage.getItem(ALERTS_OWNER_KEY) === this.network.mySessionId
    // These were for someone else who used this browser.
    if (subscription && !mine) await subscription.unsubscribe()
    if (Notification.permission === 'denied') return 'blocked'
    if (!mine || !registration || Notification.permission !== 'granted') return 'off'
    await this.subscribe(registration)
    return 'on'
  }

  private async subscribe(registration: ServiceWorkerRegistration) {
    let subscription = await registration.pushManager.getSubscription()
    if (subscription && asText(subscription.options.applicationServerKey) !== this.key) {
      await subscription.unsubscribe()
      subscription = null
    }
    subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: this.key })
    await this.network.saveAlertDevice({
      endpoint: subscription.endpoint, p256dh: asText(subscription.getKey('p256dh')), auth: asText(subscription.getKey('auth')),
    })
    localStorage.setItem(ALERTS_OWNER_KEY, this.network.mySessionId)
  }

  // Has to run straight from a click. Browsers do not ask otherwise.
  async turnOn() {
    if (store.getState().alert.changing) return
    store.dispatch(setAlertsChanging(true))
    try {
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') {
        store.dispatch(setAlertState(permission === 'denied' ? 'blocked' : 'off'))
        if (permission === 'denied') this.explainBlocked()
        return
      }
      await navigator.serviceWorker.register('/sw.js')
      const registration = await navigator.serviceWorker.ready
      await this.subscribe(registration)
      store.dispatch(setAlertState('on'))
      registration.showNotification('Alerts are on', {
        body: 'Calls and messages now reach you here, even when Workverse is closed.', tag: 'alerts-on', icon: '/icon-192.png', badge: '/badge-96.png',
      } as NotificationOptions)
    } catch (e) {
      console.warn('Could not turn alerts on', e)
      store.dispatch(addToast({ type: 'info', message: 'Alerts could not be turned on. Check your connection and try again.' }))
    } finally {
      store.dispatch(setAlertsChanging(false))
    }
  }

  async turnOff() {
    if (store.getState().alert.changing) return
    store.dispatch(setAlertsChanging(true))
    try {
      await this.forget()
      store.dispatch(setAlertState('off'))
      store.dispatch(addToast({ type: 'info', message: 'Alerts are off on this device' }))
    } catch (e) {
      console.warn('Could not turn alerts off', e)
      store.dispatch(addToast({ type: 'info', message: 'Alerts are still on. Check your connection and try again.' }))
    } finally {
      store.dispatch(setAlertsChanging(false))
    }
  }

  explainBlocked() {
    store.dispatch(addToast({ type: 'info', message: 'Your browser blocks alerts from Workverse. Allow notifications in its site settings, then try again.' }))
  }

  explainHomeScreen() {
    store.dispatch(addToast({ type: 'info', message: 'Tap Share, then Add to Home Screen. Open Workverse from there and turn on alerts.' }))
  }

  // Whoever uses this browser next must not see your messages.
  async signOut() {
    await Promise.race([this.forget().catch(() => {}), new Promise((resolve) => setTimeout(resolve, SIGN_OUT_WAIT_MS))])
  }

  private async forget() {
    const registration = await navigator.serviceWorker?.getRegistration('/')
    const subscription = await registration?.pushManager?.getSubscription()
    // Stops them here even if the server cannot be told.
    localStorage.removeItem(ALERTS_OWNER_KEY)
    if (!subscription) return
    const { endpoint } = subscription
    await subscription.unsubscribe()
    await this.network.removeAlertDevice(endpoint)
  }
}
