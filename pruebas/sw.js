// sw.js
const CACHE_NAME = 'aidanai-v16'; // 🏷️ v16 · 21-12-2026 — misma versión que window.APP_VERSION en index.html
const CACHE_URLS = [
    './', 
    './index.html', 
    './manifest.json', './icon-192-v16.png', './icon-512-v16.png', './icon-512-maskable-v16.png', './apple-touch-icon-v16.png', './favicon.ico', 
    'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js',
    'https://alcdn.msauth.net/browser/2.30.0/js/msal-browser.min.js',
    'https://cdn.jsdelivr.net/npm/echarts@5.4.3/dist/echarts.min.js',
    'https://fonts.googleapis.com/icon?family=Material+Icons',
    'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap'
];

// 1. INSTALACIÓN
self.addEventListener('install', e => {
    e.waitUntil(
        caches.open(CACHE_NAME).then(cache => {
            console.log('📦 SW: Cacheando archivos estáticos');
            return Promise.allSettled(
                CACHE_URLS.map(url => cache.add(url).catch(err => console.warn('No se pudo cachear:', url, err)))
            );
        })
    );
});

// Permite activar la nueva versión cuando el usuario pulsa el aviso de actualizar
self.addEventListener('message', e => {
    if (e.data && e.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});

// 2. ACTIVACIÓN: Limpiamos cachés antiguas
self.addEventListener('activate', e => {
    e.waitUntil(
        caches.keys().then(keys =>
            Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
        ).then(() => self.clients.claim())
    );
});

// 3. INTERCEPTOR DE RED (Fetch)
self.addEventListener('fetch', e => {
    if (e.request.method !== 'GET') { return; }
    const url = e.request.url;

    // 🛑 REGLA 1: Llamadas a la nube y precios en tiempo real NUNCA se cachean
    if (
        url.includes('graph.microsoft.com') || 
        url.includes('login.microsoftonline.com') || 
        url.includes('login.live.com') || 
        url.includes('login.microsoft.com') ||
        url.includes('api.binance.com') ||   // API de precios en tiempo real
        url.includes('api.coingecko.com') || // API de precios crypto
        url.includes('www.alphavantage.co')  // API de precios acciones
    ) {
        return;
    }

    // 🔄 REGLA 2: HTML / navegación -> Network-First (las actualizaciones se ven al instante online)
    let esHtml = e.request.mode === 'navigate';
    if (!esHtml) {
        try {
            const parsed = new URL(url);
            const isSameOrigin = parsed.origin === self.location.origin;
            esHtml = isSameOrigin && (parsed.pathname.endsWith('/index.html') || parsed.pathname.endsWith('/'));
        } catch (_) {}
    }

    if (esHtml) {
        e.respondWith(
            fetch(e.request).then(networkResponse => {
                if (url.startsWith('http') && networkResponse && networkResponse.status === 200 && networkResponse.type !== 'opaque') {
                    const clone = networkResponse.clone();
                    caches.open(CACHE_NAME).then(c => c.put(e.request, clone));
                }
                return networkResponse;
            }).catch(() =>
                caches.match(e.request, { ignoreSearch: true }).then(cached =>
                    cached || caches.match('./index.html', { ignoreSearch: true }).then(fallback =>
                        fallback || new Response('Sin conexión', {
                            status: 503,
                            headers: { 'Content-Type': 'text/plain; charset=utf-8' }
                        })
                    )
                )
            )
        );
        return;
    }

    // 🟢 REGLA 3: Recursos estáticos (JS, CSS, fuentes, manifest) -> Stale-While-Revalidate
    e.respondWith(
        caches.match(e.request, { ignoreSearch: true }).then(cachedResponse => {
            const fetchPromise = fetch(e.request).then(networkResponse => {
                if (url.startsWith('http') && networkResponse && networkResponse.status === 200 && networkResponse.type !== 'opaque') {
                    const clone = networkResponse.clone();
                    caches.open(CACHE_NAME).then(c => c.put(e.request, clone));
                }
                return networkResponse;
            }).catch(() => {
                return new Response('Sin conexión', { 
                    status: 503, 
                    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
                });
            });

            // Devuelve la caché de inmediato si existe, si no, espera a la red
            return cachedResponse || fetchPromise;
        })
    );
});