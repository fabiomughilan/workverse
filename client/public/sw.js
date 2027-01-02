// Runs in the background for people who turned alerts on, and shows the calls and messages that
// arrive while Workverse is closed (server/nakama/src/alerts.ts decides who gets one).

// Safari takes alerts away from a site that gets one and shows nothing.
const MUST_SHOW = /AppleWebKit/.test(navigator.userAgent) && !/Chrom|Edg/.test(navigator.userAgent)
const RING = [500, 250, 500, 250, 500]

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

async function appPages() {
  const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  return pages.filter((page) => new URL(page.url).pathname.startsWith('/play'))
}

async function show({ title = 'Workverse', body = '', tag = 'workverse', url = '/play', ring = false }) {
  // The open app shows it itself.
  const watching = (await appPages()).some((page) => page.visibilityState === 'visible')
  if (watching && !MUST_SHOW) return
  await self.registration.showNotification(title, {
    body,
    tag,
    icon: '/icon-192.png',
    badge: '/badge-96.png',
    data: { url },
    ...(watching ? { silent: true } : { renotify: true, requireInteraction: ring, vibrate: ring ? RING : [200] }),
  })
  if (watching) (await self.registration.getNotifications({ tag })).forEach((n) => n.close())
}

self.addEventListener('push', (event) => {
  let alert = {}
  try {
    alert = event.data.json()
  } catch {
    // Something has to be shown.
  }
  event.waitUntil(show(alert))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url ?? '/play', self.location.origin).href
  event.waitUntil(
    appPages().then((pages) => {
      const page = pages.find((p) => p.visibilityState === 'visible') ?? pages[0]
      if (!page) return self.clients.openWindow(url)
      page.postMessage({ open: url })
      return page.focus()
    })
  )
})
