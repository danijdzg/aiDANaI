// sw.js — aiDANaI-Agenda (publicada en buscar/: su alcance es esa carpeta)
const CACHE_NAME = 'aidanai-agenda-3-3-20261226';
const CACHE_URLS = [
    './',
    './index.html',
    './manifest.json',
    './favicon.ico',
    'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js',
    'https://alcdn.msauth.net/browser/2.30.0/js/msal-browser.min.js'
];

self.addEventListener('install', e => {
    e.waitUntil(
        caches.open(CACHE_NAME).then(cache =>
            Promise.allSettled(CACHE_URLS.map(url => cache.add(url).catch(() => {})))
        )
    );
    self.skipWaiting();
});

self.addEventListener('activate', e => {
    e.waitUntil(
        // Solo cachés propias de la Agenda: nunca las de otras apps del origen
        caches.keys().then(keys =>
            Promise.all(keys
                .filter(k => k.startsWith('aidanai-agenda-') && k !== CACHE_NAME)
                .map(k => caches.delete(k)))
        )
    );
    self.clients.claim();
});

self.addEventListener('fetch', e => {
    if (e.request.method !== 'GET') return;
    const url = e.request.url;
    // Microsoft y Graph nunca se cachean: datos y sesión siempre frescos
    if (
        url.includes('graph.microsoft.com') ||
        url.includes('login.microsoftonline.com') ||
        url.includes('login.live.com') ||
        url.includes('login.microsoft.com')
    ) return;

    // 3.3: al abrir la Agenda (navegación) manda la red, para que una
    // versión nueva llegue a la primera y no se sirva la copia vieja;
    // sin conexión se usa la copia guardada. El resto, copia primero.
    if (e.request.mode === 'navigate') {
        e.respondWith(
            fetch(e.request).then(res => {
                if (res && res.status === 200) {
                    const copia = res.clone();
                    caches.open(CACHE_NAME).then(c => c.put('./index.html', copia));
                }
                return res;
            }).catch(() =>
                caches.match('./index.html').then(r => r || new Response('Sin conexión', { status: 503 }))
            )
        );
        return;
    }
    e.respondWith(
        caches.match(e.request).then(cached => {
            const red = fetch(e.request).then(res => {
                if (res && res.status === 200 && res.type !== 'opaque') {
                    const copia = res.clone();
                    caches.open(CACHE_NAME).then(c => c.put(e.request, copia));
                }
                return res;
            }).catch(() => new Response('Sin conexión', { status: 503 }));
            return cached || red;
        })
    );
});


self.addEventListener('notificationclick', e => {
    e.notification.close();
    const datos = e.notification.data || {};
    // 3.3 · Posponer: «En 1 hora» / «Mañana» sin abrir la Agenda si ya está abierta
    if (e.action === 'posponer-1h' || e.action === 'posponer-manana') {
        e.waitUntil(
            clients.matchAll({ type: 'window', includeUncontrolled: true }).then(lista => {
                const msg = { tipo: 'agenda-posponer', accion: e.action,
                    clave: datos.clave || '', titulo: datos.titulo || '', cuerpo: datos.cuerpo || '' };
                if (lista.length) { lista.forEach(c => c.postMessage(msg)); return; }
                if (clients.openWindow) {
                    const q = new URLSearchParams({ posponer: e.action, clave: msg.clave, titulo: msg.titulo, cuerpo: msg.cuerpo });
                    return clients.openWindow('./?' + q.toString());
                }
            })
        );
        return;
    }
    e.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then(lista => {
            for (const c of lista) if ('focus' in c) return c.focus();
            if (clients.openWindow) return clients.openWindow('./');
        })
    );
});
