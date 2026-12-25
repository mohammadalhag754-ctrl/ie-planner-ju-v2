const CACHE_NAME = 'ie-planner-ju-v1.2.0';
const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.json',
  './data/courses.json',
  './data/sample-path.json',
  './data/fallback-data.js',
  './icons/logo.png',
  './icons/icon-192.svg',
  './icons/icon-512.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(CORE_ASSETS).catch((err) => {
        console.warn('[SW] Pre-cache partial warning:', err);
        return Promise.allSettled(
          CORE_ASSETS.map((url) => cache.add(url).catch(() => null))
        );
      });
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

function isNetworkFirstRequest(request, url) {
  if (request.mode === 'navigate') return true;
  const p = url.pathname;
  return (
    p === '/' ||
    p.endsWith('/index.html') ||
    p.endsWith('/app.js') ||
    p.endsWith('/styles.css') ||
    p.endsWith('/fallback-data.js') ||
    (p.includes('/data/') && p.endsWith('.json')) ||
    p.endsWith('.json')
  );
}

async function networkFirst(request, isNavigate) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request, { cache: 'no-store' });
    if (response && response.status === 200) {
      cache.put(request, response.clone());
    }
    return response;
  } catch (err) {
    const cached = await cache.match(request);
    if (cached) return cached;
    if (isNavigate) {
      const fallbackPage = await cache.match('./index.html');
      if (fallbackPage) return fallbackPage;
    }
    return new Response('أنت حالياً غير متصل بالإنترنت.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    // Cache-first for external fonts if already fetched; don't block offline
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request)
          .then((res) => {
            if (res && res.status === 200) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return res;
          })
          .catch(() => new Response('', { status: 504, statusText: 'Offline' }));
      })
    );
    return;
  }

  // Network-First for HTML, JS, CSS, and JSON data so deployments update immediately
  if (isNetworkFirstRequest(request, url)) {
    event.respondWith(networkFirst(request, request.mode === 'navigate'));
    return;
  }

  // Cache-first with background refresh for static icons/images
  event.respondWith(
    caches.match(request).then((cached) => {
      const fetchPromise = fetch(request)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(() => null);

      if (cached) return cached;
      return fetchPromise.then((res) => res || new Response('', { status: 504 }));
    })
  );
});
