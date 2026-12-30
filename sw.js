// Offline-Speicher: Bei Änderungen an der App die Versionsnummer erhöhen.
const C = 'training-v14';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'logo-192.png', 'logo-512.png', 'badge.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('training-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())
));
// Zuerst das Netz, ohne den 10-Minuten-Zwischenspeicher von GitHub (damit Updates sofort ankommen), ohne Empfang aus dem Speicher.
// Schriften ändern sich nie und kommen direkt aus dem Speicher.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url), font = /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (u.origin !== location.origin && !font) return;
  const net = () => fetch(e.request, font ? {} : { signal: AbortSignal.timeout(3000), cache: 'no-cache' }).then(r => {
    if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(e.request, k))); }
    return r;
  });
  const cached = () => caches.match(e.request, { ignoreSearch: !font });
  e.respondWith(font ? cached().then(r => r || net()) : net().catch(() => cached().then(r => r || Response.error())));
});
// Satzpause: Die App schickt { rest: Endzeit, text } und { rest: 0 } zum Abbrechen.
// waitUntil hält den Worker wach, bis die Meldung kommt oder abgebrochen wird.
let stop = () => {};
const shown = () => self.registration.getNotifications({ tag: 'pause' });
const clear = () => shown().then(a => a.forEach(n => n.close()));
const show = async (end, text, test) => {
  const w = await clients.matchAll({ type: 'window', includeUncontrolled: true });
  if (w.some(c => c.visibilityState === 'visible')) return;
  if ((await shown()).some(n => n.data?.end === end)) return;
  await self.registration.showNotification(test ? 'Test: Pause vorbei' : 'Pause vorbei, nächster Satz', {
    body: text, tag: 'pause', renotify: true, vibrate: [200, 100, 200, 100, 200], icon: 'logo-192.png', badge: 'badge.png', lang: 'de', data: { end }
  });
};
self.addEventListener('message', e => {
  const m = e.data || {};
  if (m.clear) return e.waitUntil(clear());
  if (!('rest' in m)) return;
  stop();
  if (!m.rest) return e.waitUntil(clear());
  e.waitUntil(new Promise(done => {
    const t = setTimeout(() => show(m.rest, m.text, m.test).catch(() => {}).then(done), Math.max(0, m.rest - Date.now()));
    stop = () => { clearTimeout(t); done(); };
    if (m.rest - Date.now() > 1000) clear();
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(w => w[0] ? w[0].focus() : clients.openWindow('./')));
});
