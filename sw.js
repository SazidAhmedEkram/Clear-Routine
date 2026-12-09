const CACHE_NAME = 'clear-routine-v2';
const APP_FILES = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        const oldCaches = cacheNames.filter(
          (cacheName) => cacheName.startsWith('clear-routine-')
            && cacheName !== CACHE_NAME,
        );

        return Promise.all(oldCaches.map((cacheName) => caches.delete(cacheName)));
      })
      .then(() => self.clients.claim()),
  );
});

// Prefer fresh files, and use the saved copy when the device is offline.
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const requestUrl = new URL(request.url);

  if (request.method !== 'GET' || requestUrl.origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const responseCopy = response.clone();
          event.waitUntil(
            caches.open(CACHE_NAME)
              .then((cache) => cache.put(request, responseCopy)),
          );
        }

        return response;
      })
      .catch(() => caches.match(request)),
  );
});
