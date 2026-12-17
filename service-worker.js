const CACHE_NAME = 'turmas-app-v4';
const APP_SHELL = [
  './',
  './index.html?v=4',
  './styles.css?v=4',
  './app.js?v=4',
  './manifest.webmanifest?v=4',
  './favicon.ico',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)),
    )),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  const request = event.request;
  const url = new URL(request.url);
  const isDocumentOrCode = request.mode === 'navigate' || /\.(html|js|css|webmanifest)$/.test(url.pathname);
  event.respondWith(
    (isDocumentOrCode ? fetch(request, { cache: 'no-store' }) : caches.match(request).then((cached) => cached || fetch(request)))
      .then((response) => {
        if (response.ok && !isDocumentOrCode) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request)),
  );
});
