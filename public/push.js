// Wird vom Service Worker mitgeladen (siehe vite.config.ts, importScripts).
// Zeigt Nachrichten vom Server an und öffnet die App beim Antippen.

self.addEventListener('push', (event) => {
  let d = {}
  try {
    d = event.data ? event.data.json() : {}
  } catch (e) {
    d = {}
  }
  event.waitUntil(
    self.registration.showNotification(d.title || 'Planer', {
      body: d.body || '',
      icon: '/planer/icon-192.png',
      tag: d.tag || undefined, // gleiche Erinnerung ersetzt sich, statt doppelt zu erscheinen
      silent: true, // lautlos, wo das System es zulässt (am iPhone zusätzlich in den iOS-Einstellungen)
      data: { url: '/planer/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((fenster) => {
      for (const f of fenster) {
        if ('focus' in f) return f.focus()
      }
      return self.clients.openWindow('/planer/')
    }),
  )
})
