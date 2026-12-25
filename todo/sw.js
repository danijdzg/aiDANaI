const CACHE_NAME = 'aidanai-todo-v15';
const CACHE_PREFIX = 'aidanai-todo-';
const urlsToCache = ['./','./index.html','./manifest.json','./icon-192-mini.png','./icon-512-mini.png'];
// v15: números de al menos 16px en tiempo, precios, resumen, pastillas y versión. v14: doble toque en el botón central de la raíz abre el Menú (../menu/), con aviso si hay ramas abiertas; ayuda actualizada.
// v13: pastillas de la raíz apiladas en flujo sin solapes (ajuste medido de la cruz), burbuja de rama más pequeña y discreta (38px) y pulido profesional.
// v12: cerrar ramas de verdad (✕ Cerrar en burbuja, ✕ Cerrar todo en raíz) y arranque siempre en el menú al reabrir.
// v11: ayuda pormenorizada para Norma dentro de la raíz (botón ? Ayuda).
// v10: manifest solo «any» para que Android añada margen y no recorte
// el lema del icono (PNG maskable con zona segura listo en local,
// pendiente de subir por la web de GitHub), huella
// activable dentro de Todo y marco legible en ventana baja/horizontal.
// v9: resumen de hoy de Agenda bajo el reloj en la raíz
// (localStorage aidanai-resumen-hoy + postMessage de Agenda v22).
// v8: al volver a Cuentas/Agenda tras más de 5 min sin verse, la raíz les
// avisa por postMessage (aidanai-volver-rama) para que refresquen datos.
// v7: atajos de pulsación larga con acción (Nuevo gasto, Nuevo evento,
// Entrenar, Calculadora); la raíz los sirve desde esta caché ignorando
// ?app=...&accion=... y abre la rama con volver=todo y accion=...
// v6: la versión nueva espera en la memoria guardada y la raíz avisa con
// la pastilla «Versión nueva lista…»; solo se activa al tocarla
// (mensaje SKIP_WAITING) o al cerrar la app del todo.
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(urlsToCache))); });
self.addEventListener('message', e => { if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.map(k => (k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME) ? caches.delete(k) : null))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith('http')) return;
  const url = new URL(e.request.url);
  // Solo la raíz Todo en uno va a caché; las 4 apps y los datos frescos, a la red
  if (url.origin !== self.location.origin || !url.pathname.startsWith(new URL('./', self.location.href).pathname)) return;
  if (url.href.includes('api.open-meteo.com') || url.href.includes('api.coingecko.com')) return;
  e.respondWith(caches.open(CACHE_NAME).then(cache => cache.match(e.request, { ignoreSearch: true }).then(cached => {
    const fetched = fetch(e.request).then(r => { if (r && r.status === 200 && r.type !== 'opaque') cache.put(e.request, r.clone()); return r; }).catch(() => cached);
    return cached || fetched;
  })));
});
