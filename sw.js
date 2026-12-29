// Offline-Speicher: Bei Änderungen an der App die Versionsnummer erhöhen.
const C = 'training-v10';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'logo-192.png', 'logo-512.png'];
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
