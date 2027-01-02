const CACHE_NAME = 'aidanai-calc-26-5-20270102';
const CACHE_PREFIX = 'aidanai-calc-';
const ASSETS = ['index.html', 'manifest.json', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'icon-bonsai.png'];

self.addEventListener('install', e => {
    e.waitUntil((async () => {
        const cache = await caches.open(CACHE_NAME);
        const res = await fetch('index.html', { cache: 'reload' });
        if (!res.ok) throw new Error('No se pudo descargar index.html');
        await cache.put('index.html', res);
        await Promise.allSettled(ASSETS.slice(1).map(async asset => {
            const r = await fetch(asset, { cache: 'reload' });
            if (r.ok) await cache.put(asset, r);
        }));
        await self.skipWaiting();
    })());
});

self.addEventListener('activate', e => e.waitUntil(
    caches.keys()
        .then(ks => Promise.all(ks.filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME).map(k => caches.delete(k))))
        .then(() => self.clients.claim())
));

self.addEventListener('fetch', e => {
    if (e.request.method !== 'GET') return;
    const url = new URL(e.request.url);
    if (url.origin !== self.location.origin) return;
    const scope = new URL('./', self.location.href).pathname;
    if (!url.pathname.startsWith(scope)) return;
    const isIndex = url.pathname === scope || url.pathname === scope + 'index.html';
    if (isIndex) {
        const trabajo = (async () => {
            let cache = null, cached = null;
            try { cache = await caches.open(CACHE_NAME); cached = await cache.match('index.html'); } catch (err) {}
            const red = fetch(new URL('index.html', self.location.href), { cache: 'no-cache' })
                .then(async res => {
                    if (res.ok) { if (cache) { try { await cache.put('index.html', res.clone()); } catch (err) {} } return res; }
                    return cached || res;
                });
            if (!cached) return red;
            const espera = new Promise(resolve => setTimeout(() => resolve(cached), 3000));
            return Promise.race([red.catch(() => cached), espera]);
        })();
        e.waitUntil(trabajo.catch(() => {}));
        e.respondWith(trabajo);
        return;
    }
    const trabajo = (async () => {
        let cache = null, cached = null;
        try { cache = await caches.open(CACHE_NAME); cached = await cache.match(e.request, { ignoreSearch: true }); } catch (err) {}
        const red = fetch(e.request, { cache: 'no-cache' })
            .then(async res => {
                if (res.ok && cache) { try { await cache.put(e.request, res.clone()); } catch (err) {} }
                return res;
            })
            .catch(err => { if (cached) return cached; throw err; });
        return cached || red;
    })();
    e.waitUntil(trabajo.catch(() => {}));
    e.respondWith(trabajo);
});
