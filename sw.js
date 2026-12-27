// Castle Keep service worker: precaches the whole game for offline play.
// Bump VERSION on every deploy so phones pick up the new files.
const VERSION = 'castle-keep-v2';
const ASSETS = [
  './',
  'index.html',
  'style.css',
  'manifest.json',
  'src/main.js',
  'src/game.js',
  'src/config.js',
  'src/waves.js',
  'src/map.js',
  'src/rng.js',
  'src/render.js',
  'src/sprites.js',
  'src/scenery.js',
  'src/audio.js',
  'src/ui.js',
  'src/storage.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png',
];

self.addEventListener('install', (event) => {
  // cache: 'reload' skips the browser's HTTP cache so a new version never mixes in old files.
  const requests = ASSETS.map((url) => new Request(url, { cache: 'reload' }));
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(requests)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Cache-first from the versioned precache (all files always match one version),
// falling back to the network for anything else.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === 'navigate') {
        const shell = await cache.match('./');
        try {
          return await fetch(req);
        } catch {
          if (shell) return shell;
          throw new Error('offline');
        }
      }
      return fetch(req);
    }),
  );
});
