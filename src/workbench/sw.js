const CACHE = 'hildarar-studio-v2';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './src/ui/theme.css',
  './src/workbench/app.js',
  './data/meta.json',
  './data/ships_v2.json',
  './data/gift_rules.json',
  './data/dead_folk.json',
  './data/equipment_v1.json',
  './data/combat_v1.json',
  './data/sacred_decks.json',
  './data/tongues_v08.json',
  './data/chronicle_timeline.json',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
