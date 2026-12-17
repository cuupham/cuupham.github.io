/* Scoped to the game route. Cloud account traffic is always fetched directly. */
const prefix = 'tobi-tram-den-offline-';
const cacheName = prefix + '2';
const page = '/games/tram-den-mua-nuoc.html';
const modules = '/src/features/games/tram-den-mua-nuoc/';
const images = '/assets/images/games/tram-den-mua-nuoc/';
const sound = '/assets/audio/games/tram-den-mua-nuoc/';
const files = [
  page, '/src/pages/tram-den-mua-nuoc.js', '/src/features/theme/theme-toggle.js',
  ...['audio', 'cloud', 'cloud-config', 'game', 'render', 'stages', 'storage'].map(name => modules + name + '.js'),
  ...['base', 'covers', 'games', 'novel-fonts', 'tram-den-mua-nuoc'].map(name => '/assets/styles/' + name + '.css'),
  '/assets/images/brand/tobirift.svg',
  ...[
    'an', 'an-attack', 'an-celebrate', 'an-dodge', 'an-hook', 'an-hurt', 'an-jump',
    'an-run-1', 'an-run-2', 'ben-phao', 'cong-hai-tang', 'cover', 'cover-wide',
    'cua-cong-noi', 'dau', 'den-lech-dong', 'phao-kep', 'pin', 'story-ending',
    'story-intro', 'story-sluice', 'story-tower', 'toi-kenh', 'tram-den-cuoi', 'vit-dong', 'xe-gat',
  ].map(name => images + name + '.webp'),
  ...['boss-intense', 'boss', 'menu', 'stage-1', 'stage-2', 'stage-3']
    .flatMap(name => [sound + name + '.ogg', sound + name + '.m4a']),
  ...['effects.json', 'effects.ogg', 'effects.wav'].map(name => sound + name),
];
const known = new Set(files);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(prefix) && key !== cacheName)
    .map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !known.has(url.pathname)) return;
  event.respondWith(fetch(request).then(async response => {
    if (response.ok && response.status === 200) {
      try {
        const cache = await caches.open(cacheName);
        await cache.put(url.pathname, response.clone());
      } catch { /* Online play does not depend on the cache quota. */ }
    }
    return response;
  }).catch(async () => {
    const cache = await caches.open(cacheName);
    return await cache.match(url.pathname) ?? Response.error();
  }));
});
