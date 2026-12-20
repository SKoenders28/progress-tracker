// Keeps the app working in the gym without signal.
const C = 'pt-v9';
const SHELL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(SHELL))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const timeout = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('slow')), ms))]);
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.hostname.endsWith('supabase.co')) return; // data always goes live
  if (u.origin === location.origin) {
    // newest version when online, saved copy when offline or slow
    e.respondWith(timeout(fetch(r), 4000).then(res => { const cp = res.clone(); caches.open(C).then(c => c.put(r, cp)); return res; })
      .catch(() => caches.match(r).then(m => m || caches.match('./index.html'))));
    return;
  }
  // fonts and the database library: saved copy first
  e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { if (res.ok || res.type === 'opaque') { const cp = res.clone(); caches.open(C).then(c => c.put(r, cp)); } return res; })));
});

// Rest timer outside the app: shows the rest in the notification bar and alerts when it ends,
// even if the app is closed or the phone is locked.
let restEnd = 0;
const hhmm = t => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
self.addEventListener('message', e => {
  const d = e.data || {};
  if (d.t !== 'timer') return;
  restEnd = d.end || 0;
  if (!restEnd) {
    e.waitUntil(self.registration.getNotifications({ tag: 'rest' }).then(ns => ns.forEach(n => n.close())));
    return;
  }
  const end = restEnd, lab = d.lab || 'Rest';
  e.waitUntil((async () => {
    try {
      await self.registration.showNotification('Resting · next set at ' + hhmm(end), {
        tag: 'rest', body: lab, silent: true, timestamp: end, icon: 'icon-192.png', badge: 'icon-192.png'
      });
    } catch (_) {}
    await new Promise(r => setTimeout(r, Math.max(0, end - Date.now())));
    if (restEnd !== end) return;
    try {
      await self.registration.showNotification('Rest over. Next set!', {
        tag: 'rest', renotify: true, requireInteraction: true, body: lab,
        vibrate: [300, 100, 300, 100, 600], icon: 'icon-192.png', badge: 'icon-192.png'
      });
    } catch (_) {}
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  }));
});
