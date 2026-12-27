const CACHE_NAME = 'aidanai-calc-26-1-20261227';
const CACHE_PREFIX = 'aidanai-calc-';
const ASSETS = ['./', 'index.html', 'manifest.json'];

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
        .then(ks => Promise.all(ks.filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME).map(k => caches.delete(k))))
        .then(() => self.clients.claim())
));

self.addEventListener('fetch', e => {
    if (e.request.method !== 'GET') return;
    const url = new URL(e.request.url);

    if (url.hostname === 'api.coingecko.com') {
        e.respondWith((async () => {
            const cache = await caches.open(CACHE_NAME);
            try {
                const res = await fetch(e.request);
                if (res.ok) e.waitUntil(cache.put(e.request, res.clone()));
                return res;
            } catch (err) {
                const cached = await cache.match(e.request);
                if (cached) return cached;
                throw err;
            }
        })());
        return;
    }

    if (url.origin !== self.location.origin) return;
    const scope = new URL('./', self.location.href).pathname;
    if (!url.pathname.startsWith(scope)) return;
    const isIndex = url.pathname === scope || url.pathname === scope + 'index.html';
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
