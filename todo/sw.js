const CACHE_NAME = 'aidanai-todo-v19';
const CACHE_PREFIX = 'aidanai-todo-';
const urlsToCache = ['./index.html','./manifest.json','./icon-192-bonsai-v19.png','./icon-512-bonsai-v19.png','./bonsai-central-v19.png'];
// v18: la cita solo se ve con la cruz plegada; desplegada se oculta
// v17: cita visible abajo (centrado fijado sin animación)
// v16: una sola aplicación con la paleta de Cuentas y bugs eliminados
// (doble sesión con Ctrl-clic, recarga sin conexión, rama 404, inert,
// postMessage solo de la rama actual, burbuja, doble toque, atajo bajo
// splash, cripto por moneda, throttles y «días» con su acento).
// La raíz se guarda siempre con la clave ./index.html, sin variantes
// ?app=..., y el precache no se cae entero si un archivo falla.
// v15: números de al menos 16px. v14: doble toque centro abre el Menú.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE_NAME).then(c =>
    Promise.all(urlsToCache.map(u => c.add(u).catch(() => null)))
  ));
});
self.addEventListener('message', e => { if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.map(k => (k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME) ? caches.delete(k) : null))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith('http')) return;
  const url = new URL(e.request.url);
  const scope = new URL('./', self.location.href).pathname;
  // Solo la raíz Todo en uno va a caché; las 4 apps y los datos, a la red
  if (url.origin !== self.location.origin || !url.pathname.startsWith(scope)) return;
  const esRaiz = url.pathname === scope || url.pathname === scope + 'index.html';
  const clave = esRaiz ? new URL('./index.html', self.location.href).href : e.request;
  e.respondWith(caches.open(CACHE_NAME).then(cache => cache.match(clave, { ignoreSearch: true }).then(cached => {
    const fetched = fetch(e.request).then(r => {
      if (r && r.status === 200 && r.type !== 'opaque') cache.put(clave, r.clone());
      return r;
    }).catch(() => cached || cache.match('./index.html'));
    return cached || fetched;
  })));
});
