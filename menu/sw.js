const CACHE_NAME = 'aidanai-menu-v29-20261227';
const CACHE_PREFIX = 'aidanai-menu-';
const ASSETS = [
  './',
  'index.html',
  'manifest.json',
  'icon-192-v25.png',
  'icon-512-v25.png'
];

self.addEventListener('install', e => {
    self.skipWaiting();
    e.waitUntil(caches.open(CACHE_NAME).then(async cache => {
        await Promise.allSettled(ASSETS.map(async asset => {
            const res = await fetch(asset, { cache: 'reload' });
            if (res.ok) await cache.put(asset === './' ? 'index.html' : asset, res);
        }));
    }));
});

self.addEventListener('activate', e => e.waitUntil(
    caches.keys()
        .then(ks => Promise.all(ks.filter(k => k.startsWith(CACHE_PREFIX) && !k.startsWith('aidanai-menu-mini-') && k !== CACHE_NAME).map(k => caches.delete(k))))
        .then(() => self.clients.claim())
));

self.addEventListener('fetch', e => {
    if (e.request.method !== 'GET') return;
    const url = new URL(e.request.url);
    if (url.origin !== self.location.origin) return;
    if (url.pathname.includes('/menu/mini/')) return;
    const isIndex = e.request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
    if (isIndex) {
        e.respondWith((async () => {
            const cache = await caches.open(CACHE_NAME);
            try {
                const res = await fetch(e.request);
                if (res.ok) e.waitUntil(cache.put('index.html', res.clone()));
                return res;
            } catch (err) {
                const cached = await cache.match('index.html');
                if (cached) return cached;
                throw err;
            }
        })());
        return;
    }
    e.respondWith((async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(e.request, { ignoreSearch: true });
        if (cached) return cached;
        const res = await fetch(e.request);
        if (res.ok) e.waitUntil(cache.put(e.request, res.clone()));
        return res;
    })());
});
