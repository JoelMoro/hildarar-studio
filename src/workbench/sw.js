const CACHE = 'hildarar-studio-v0.24.1';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './vendor/leaflet/leaflet.css',
  './vendor/leaflet/leaflet.js',
  './src/ui/theme.css',
  './src/ui/host.js',
  './src/ui/command-palette.js',
  './src/workbench/app.js',
  './src/tools/studio-home.js',
  './src/core/dice.js',
  './src/core/survivor.js',
  './src/core/gift.js',
  './src/core/naval.js',
  './src/core/xlsx-bridge.js',
  './src/core/creator.js',
  './src/core/tongues.js',
  './src/tools/survivor-creator.js',
  './src/tools/survivor-ledger.js',
  './src/tools/gift-tt-desk.js',
  './src/tools/naval-combat-v2.js',
  './src/tools/equipment-workshop.js',
  './src/tools/combat-maneuvers.js',
  './src/tools/sacred-decks.js',
  './src/tools/name-forge.js',
  './src/tools/chronicle-timeline.js',
  './src/tools/world-atlas.js',
  './src/tools/cel-hildarar.js',
  './assets/hildarar_map_wash.webp',
  './assets/hildarar_map_ink.webp',
  './assets/sky_hildarar.webp',
  './assets/sky_earth.webp',
  './data/meta.json',
  './data/ships_v2.json',
  './data/gift_rules.json',
  './data/dead_folk.json',
  './data/equipment_v1.json',
  './data/combat_v1.json',
  './data/sacred_decks.json',
  './data/tongues_v08.json',
  './data/chronicle_timeline.json',
  './data/atlas_v1.json',
  './data/creator_v1.json',
  './data/cel_hildarar.json',
  './data/earth_sky.json',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
