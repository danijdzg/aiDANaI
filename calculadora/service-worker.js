const CACHE_NAME = 'aidanai-calc-v3';
const CACHE_PREFIX = 'aidanai-calc-';
const ASSETS = ['.', 'index.html', 'manifest.json'];

self.addEventListener('install', e => {
    self.skipWaiting();
    e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(ASSETS)));
});

self.addEventListener('activate', e => e.waitUntil(
    // Solo se borran cachés propias de la calculadora, nunca las de otras apps del mismo origen.
    caches.keys()
        .then(ks => Promise.all(ks.filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME).map(k => caches.delete(k))))
        .then(() => self.clients.claim())
));

self.addEventListener('fetch', e => {
    if (e.request.method !== 'GET') return;
    const url = new URL(e.request.url);

    // Precios: red primero (datos frescos), respaldo de la caché propia.
    if (url.hostname === 'api.coingecko.com') {
        e.respondWith(
            fetch(e.request).catch(() => caches.open(CACHE_NAME).then(c => c.match(e.request)))
        );
        return;
    }

    // Otros orígenes (fuentes, CDN de ApexCharts): sin interceptar, van directos a la red.
    if (url.origin !== self.location.origin) return;

    // index.html (y la raíz de la carpeta): red primero para no servir código viejo
    // para siempre; la copia en caché solo se usa si no hay conexión.
    const isIndex = e.request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
    if (isIndex) {
        e.respondWith(
            fetch(e.request).then(res => {
                if (res.ok) {
                    const copy = res.clone();
                    caches.open(CACHE_NAME).then(c => c.put(e.request, copy));
                }
                return res;
            }).catch(() => caches.open(CACHE_NAME).then(c => c.match(e.request, { ignoreSearch: true })))
        );
        return;
    }

    // Resto de estáticos propios (manifest.json): caché primero, y se guarda al descargar.
    e.respondWith(
        caches.open(CACHE_NAME).then(async cache => {
            const cached = await cache.match(e.request);
            if (cached) return cached;
            const res = await fetch(e.request);
            if (res.ok) cache.put(e.request, res.clone());
            return res;
        })
    );
});
