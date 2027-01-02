const CACHE_NAME = 'aidanai-todo-26-7-20270102';
const CACHE_PREFIX = 'aidanai-todo-';
const urlsToCache = ['./index.html','./manifest.json','./icon-192-bonsai-v19.png','./bonsai-central-v21.svg','./ayuda.html']; // 26.7: fuera el icono 512 (345 KB, no se ve en pantalla; el manifest lo sigue declarando)
// v21: precache sin caché HTTP (cache:'reload' + put, nunca se
// guarda un index viejo), revalidación con waitUntil, fallback a
// index solo en navegaciones y caída a red si Cache Storage falla.
// La raíz se guarda siempre con la clave ./index.html, sin variantes
// ?app=..., y el precache no se cae entero si un archivo falla.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE_NAME).then(cache =>
    Promise.all(urlsToCache.map(u =>
      fetch(new Request(u, { cache: 'reload' }))
        .then(r => {
          if (r && r.status === 200 && r.type !== 'opaque') return cache.put(u, r);
          // 26.9: sin index no hay instalación que valga ni
          // pastilla de «versión lista» engañosa
          if (u === './index.html') throw new Error('sin index en precache');
          return null;
        })
        .catch(err => { if (u === './index.html') throw err; return null; })
    ))
  ));
});
self.addEventListener('message', e => { if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.map(k => (k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME) ? caches.delete(k) : null))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith('http')) return;
  const url = new URL(e.request.url);
  const scope = new URL('./', self.location.href).pathname;
  // Solo la raíz aiDANaI va a caché; las 4 apps y los datos, a la red
  if (url.origin !== self.location.origin || !url.pathname.startsWith(scope)) return;
  const esRaiz = url.pathname === scope || url.pathname === scope + 'index.html';
  const clave = esRaiz ? new URL('./index.html', self.location.href).href : e.request;
  e.respondWith(
    caches.open(CACHE_NAME).then(cache =>
      cache.match(clave, { ignoreSearch: true }).then(cached => {
        const fetched = fetch(e.request, { cache: 'no-cache' }).then(r => {
          if (r && r.status === 200 && r.type !== 'opaque') {
            return cache.put(clave, r.clone()).then(() => r).catch(() => r);
          }
          return r;
        }).catch(() => {
          if (cached) return cached;
          // Sin red y sin copia: solo las navegaciones caen al index
          if (e.request.mode === 'navigate') return cache.match('./index.html');
          throw new Error('sin conexión');
        });
        if (cached) {
          // Revalidación en segundo plano, viva hasta terminar
          e.waitUntil(fetched.catch(() => null));
          return cached;
        }
        return fetched;
      })
    ).catch(() => fetch(e.request))
  );
});
