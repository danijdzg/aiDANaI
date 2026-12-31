// sw.js — aiDANaI-Agenda 26.4 (publicada en buscar/: su alcance es esa carpeta)
const CACHE_NAME = 'aidanai-agenda-26-4-20261231';
const CACHE_URLS = [
    './index.html',
    './manifest.json',
    './favicon.ico',
    'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js',
    'https://alcdn.msauth.net/browser/2.30.0/js/msal-browser.min.js'
];
const CDN_PERMITIDOS = new Set(CACHE_URLS.filter(u => u.startsWith('https://')));

// 26.2: ninguna espera de red del SW es infinita (red lenta o cautiva
// no debe dejar la Agenda sin abrir teniendo copia en caché).
function fetchConLimite(url, opciones, ms) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const t = ctrl ? setTimeout(() => ctrl.abort(), ms) : null;
    return fetch(url, ctrl ? { ...(opciones || {}), signal: ctrl.signal } : opciones)
        .finally(() => { if (t) clearTimeout(t); });
}

self.addEventListener('install', e => {
    e.waitUntil(
        caches.open(CACHE_NAME).then(cache =>
            Promise.allSettled(CACHE_URLS.map(url =>
                fetchConLimite(url, { cache: 'reload' }, 15000).then(res => {
                    if (res && (res.status === 200 || res.type === 'opaque')) return cache.put(url, res);
                }).catch(() => {})
            ))
        ).then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', e => {
    e.waitUntil(
        // Solo cachés propias de la Agenda: nunca las de otras apps del origen
        caches.keys().then(keys =>
            Promise.all(keys
                .filter(k => k.startsWith('aidanai-agenda-') && k !== CACHE_NAME)
                .map(k => caches.delete(k)))
        ).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', e => {
    if (e.request.method !== 'GET') return;
    const url = new URL(e.request.url);
    // Microsoft, Graph y Google (GIS y Calendar API) nunca se cachean: datos y sesión siempre frescos.
    // De otros orígenes solo los CDN precargados conocidos.
    const propio = url.origin === self.location.origin &&
        url.pathname.startsWith(new URL('./', self.location.href).pathname);
    if (!propio && !CDN_PERMITIDOS.has(e.request.url)) return;

    if (e.request.mode === 'navigate') {
        // Red primero, pero si tarda más de 4,5 s se abre la copia en
        // caché y la red sigue actualizándola por detrás.
        const red = fetch(e.request).then(res => {
            if (res && res.status === 200) {
                const copia = res.clone();
                caches.open(CACHE_NAME).then(c => c.put('./index.html', copia)).catch(() => {});
            }
            return res;
        });
        e.waitUntil(red.catch(() => {}));
        const limite = new Promise(res => setTimeout(() => res(null), 4500));
        e.respondWith(
            Promise.race([red, limite]).then(res => {
                if (res) return res;
                return caches.open(CACHE_NAME).then(c => c.match('./index.html'))
                    .then(r => r || red);
            }).catch(() =>
                caches.open(CACHE_NAME).then(c => c.match('./index.html'))
                    .then(r => r || new Response('Sin conexión', { status: 503 }))
            )
        );
        return;
    }
    e.respondWith(
        caches.open(CACHE_NAME).then(cache => cache.match(e.request).then(cached => {
            const red = fetch(e.request).then(res => {
                if (res && res.status === 200 && res.type !== 'opaque') {
                    const copia = res.clone();
                    e.waitUntil(cache.put(e.request, copia));
                }
                return res;
            }).catch(() => cached || new Response('Sin conexión', { status: 503 }));
            return cached || red;
        }))
    );
});

function clientesAgenda(lista) {
    const base = new URL('./', self.location.href).href;
    return lista.filter(c => c.url && c.url.startsWith(base));
}

self.addEventListener('notificationclick', e => {
    e.notification.close();
    const datos = e.notification.data || {};
    if (e.action === 'posponer-1h' || e.action === 'posponer-manana') {
        e.waitUntil(
            clients.matchAll({ type: 'window', includeUncontrolled: true }).then(lista => {
                const propias = clientesAgenda(lista);
                const msg = { tipo: 'agenda-posponer', accion: e.action,
                    clave: datos.clave || '', titulo: datos.titulo || '', cuerpo: datos.cuerpo || '' };
                if (propias.length) { propias.forEach(c => c.postMessage(msg)); return; }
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
            const propias = clientesAgenda(lista);
            for (const c of propias) if ('focus' in c) return c.focus();
            if (clients.openWindow) return clients.openWindow('./');
        })
    );
});
