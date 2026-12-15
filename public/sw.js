const CACHE_NAME = 'jugnu-udaan-__BUILD_ID__';

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(Promise.resolve());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never serve or cache uncompiled development source files
  if (url.pathname.includes('/src/')) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then(async (response) => {
          if (response.ok && response.status === 200) {
            const clone = response.clone();
            const text = await clone.text();
            if (!text.includes('/src/main.tsx')) {
              const cache = await caches.open(CACHE_NAME);
              await cache.put(request, response.clone());
            }
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) {
            const text = await cached.clone().text();
            if (!text.includes('/src/main.tsx')) {
              return cached;
            }
          }
          const scopeIndex = await caches.match(new URL('./index.html', self.registration.scope).href);
          if (scopeIndex) {
            const text = await scopeIndex.clone().text();
            if (!text.includes('/src/main.tsx')) {
              return scopeIndex;
            }
          }
          return Response.error();
        }),
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then(async (response) => {
        if (response.ok && response.status === 200 && !request.headers.has('range')) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        return cached || Response.error();
      }),
  );
});
