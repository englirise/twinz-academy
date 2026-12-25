/* Twinz Academy — service worker (offline shell) */
const CACHE = 'twinz-v54';
const CORE = [
  './',
  './index.html',
  './app.css',
  './app.js',
  './views-home.js',
  './views-students.js',
  './views-groups.js',
  './views-money.js',
  './views-settings.js',
  './views-reports.js',
  './views-qr.js',
  './views-phase4.js',
  './views-exams.js',
  './views-dues.js',
  './views-assistant.js',
  './views-settle.js',
  './views-portal.js',
  './views-guardian.js',
  './manifest.json',
  './logo.png',
  './icon-192.png',
  './icon-512-maskable.png',
  './icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(CORE.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Supabase / CDN / fonts: network only (never cache data)
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req)
        .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; })
        .catch(() => hit);
      return hit || net;
    })
  );
});
