const CACHE_NAME = 'klaro-cache-v10-contextes';
const APP_SHELL = ['/', '/index.html', '/dictionnaire.html', '/privacy.html', '/manifest.json'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  // Jamais de cache pour les API / bases de données : données toujours fraîches
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Pages : réseau d'abord (contenu à jour), cache en secours hors ligne
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          const copie = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copie));
          return res;
        })
        .catch(() => caches.match(event.request).then((r) => r || caches.match('/index.html')))
    );
    return;
  }
  // Ressources statiques du même domaine : cache d'abord, mise à jour en fond
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const reseau = fetch(event.request)
        .then((res) => {
          if (res.ok) {
            const copie = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copie));
          }
          return res;
        })
        .catch(() => cached);
      return cached || reseau;
    })
  );
});
