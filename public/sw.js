/* Service worker de InspectaHSEC: guarda la app completa para usarla sin conexión.
 * - install: descarga todos los archivos listados en precache.json (lo genera el build).
 * - navegación: red primero, y si no hay conexión responde con la app guardada.
 * - resto de GET del mismo origen: caché primero, actualiza en segundo plano.
 * Los datos de las inspecciones NO pasan por aquí: viven en IndexedDB.
 */
const BUILD = new URL(self.location.href).searchParams.get('v') || 'dev';
const CACHE = `hsec-${BUILD}`;
const CORE = ['./', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      let files = [];
      try {
        const res = await fetch('./precache.json', { cache: 'no-store' });
        files = (await res.json()).files.map((f) => './' + f);
      } catch {
        /* sin manifiesto: queda el caché en ejecución */
      }
      await cache.addAll([...new Set([...CORE, ...files])]);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith('hsec-') && k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(async () => (await caches.match('./', { ignoreSearch: true })) || Response.error()),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req);
      const refresh = fetch(req)
        .then((res) => {
          if (res.ok) cache.put(req, res.clone());
          return res;
        })
        .catch(() => undefined);
      return hit || (await refresh) || Response.error();
    })(),
  );
});
