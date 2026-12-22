const CACHE_NAME = 'aidanai-calc-v2';
const ASSETS = ['.', 'index.html', 'manifest.json'];

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(ASSETS))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
    // Estrategia diferente para API y Assets
    if (e.request.url.includes('api.coingecko.com')) {
        // Network First para precios (queremos datos frescos)
        e.respondWith(
            fetch(e.request).catch(() => caches.match(e.request))
        );
    } else {
        // Cache First para la app (velocidad instantánea)
        e.respondWith(
            caches.match(e.request).then(res => res || fetch(e.request))
        );
    }
});