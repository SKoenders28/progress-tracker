// Keeps the app working in the gym without signal.
const C = 'ptf-v10';
const SHELL = ['./', './index.html', './manifest.json', '../friends.js', '../coach.js', '../icon3-192.png', '../icon3-512.png', '../apple-touch-icon3.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(SHELL))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ptf-') && k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const timeout = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('slow')), ms))]);
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.hostname.endsWith('supabase.co')) return; // data always goes live
  if (u.pathname.endsWith('.mp4')) return; // Safari loads video in pieces, leave that to the browser
  if (u.origin === location.origin) {
    // newest version when online, saved copy when offline or slow
    e.respondWith(timeout(fetch(u.href, { cache: 'no-cache', credentials: 'same-origin' }), 4000).then(res => { const cp = res.clone(); caches.open(C).then(c => c.put(r, cp)); return res; })
      .catch(() => caches.match(r).then(m => m || caches.match('./index.html'))));
    return;
  }
  // fonts and the database library: saved copy first
  e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { if (res.ok || res.type === 'opaque') { const cp = res.clone(); caches.open(C).then(c => c.put(r, cp)); } return res; })));
});

// Rest timer outside the app: a live countdown in the notification bar and lock screen,
// then an alert when the rest is over, even if the app is closed.
let restEnd = 0, loop = 0;
const mmss = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
const sleep = ms => new Promise(r => setTimeout(r, ms));
self.addEventListener('message', e => {
  const d = e.data || {};
  if (d.t !== 'timer') return;
  const id = ++loop;
  restEnd = d.end || 0;
  if (!restEnd) {
    e.waitUntil(self.registration.getNotifications({ tag: 'rest' }).then(ns => ns.forEach(n => n.close())));
    return;
  }
  const end = restEnd, body = d.next || d.lab || 'Rest';
  e.waitUntil((async () => {
    while (loop === id) {
      const left = Math.ceil((end - Date.now()) / 1000);
      if (left <= 0) break;
      try {
        await self.registration.showNotification(mmss(left) + ' left', {
          tag: 'rest', body: 'Resting · ' + body, silent: true, renotify: false, timestamp: end,
          icon: '../icon3-192.png', badge: '../splash-192.png', data: { end }
        });
      } catch (_) {}
      await sleep(Math.max(200, (end - Date.now()) % 1000 || 1000));
    }
    if (loop !== id) return;
    try {
      await self.registration.showNotification(/· go!$/.test(d.lab || '') ? 'Stop! Tick it ✓' : '0:00 · Go!', {
        tag: 'rest', renotify: true, requireInteraction: true, body,
        vibrate: [300, 100, 300, 100, 600], icon: '../icon3-192.png', badge: '../splash-192.png'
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
