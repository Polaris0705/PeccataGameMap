/* 햄카타 서비스 워커 — 앱 설치 + 푸시 알림 */
const CACHE = 'peccata-v362';
const SHELL = ['./', './index.html', './scheduler.html', './gifkit.js', './chat.js', './games.js', './games2.js', './kpdata.js', './games3.js', './rhythm.js', './shelf.js', './titles.js', './riddles.js', './dotedit.js', './furnmask.js', './furnmgr.js', './social.js', './fortune.js', './avatar.js', './kpmenu.js', './dotio.js', './board.js', './drops.js', './handout.js', './itemdot.js', './tour.js', './stand.js', './invest.js', './skin.css', './layout.js', './artmgr.js', './party.js', './party2.js', './bots.js', './draw.js', './room.js', './roomtiles.png?v=2', './furnq.js', './tycoon.js', './icons.js', './lineicon.js', './fonts/Galmuri11.woff2', './fonts/Galmuri11-Bold.woff2', './config.js', './manifest.json', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== 'peccata-pic').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// 같은 사이트 파일만: 네트워크 우선, 끊기면 캐시
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/__pic/')) return;
  e.respondWith(
    fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then(r => {
      if (r.ok) { const cp = r.clone(); const key = u.pathname.endsWith('config.js') ? './config.js' : e.request; caches.open(CACHE).then(c => c.put(key, cp)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(m => m || caches.match('./index.html')))
  );
});

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data && e.data.text() }; }
  const title = d.title || 'Ⅶ・peccata';
  e.waitUntil(self.registration.showNotification(title, {
    body: d.body || '',
    icon: 'icon-192.png',
    badge: 'badge-96.png',
    tag: d.tag || 'peccata',
    renotify: true,
    requireInteraction: d.tag === 'call',
    vibrate: [200, 100, 200, 100, 300],
    data: { url: d.url || './' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) { if (c.url.startsWith(self.registration.scope)) { c.focus(); return; } }
    return self.clients.openWindow(url);
  }));
});
