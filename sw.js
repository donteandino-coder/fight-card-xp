// Only here so the phone can show a banner when a reading round ends. It stores nothing.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then((L) => (L[0] ? L[0].focus() : self.clients.openWindow('./index.html')))); });
