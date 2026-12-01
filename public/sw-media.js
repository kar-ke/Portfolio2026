/* Scoped Cache-First Service Worker for Karthikeyan Portfolio Media Assets */
const CACHE_VERSION = 'karke-portfolio-media-v3';

/**
 * Only cache immutable optimized media assets and static portfolio media/PDF files.
 * HTML documents, JS/CSS bundles, and API requests are intentionally bypassed so
 * updates deploy cleanly without stale-shell issues.
 */
function isCacheableMediaRequest(request) {
  if (request.method !== 'GET') return false;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return false;

  const pathname = url.pathname;
  if (pathname.startsWith('/assets/optimized/')) {
    return /\.(avif|webp|png|jpe?g)$/i.test(pathname);
  }
  if (pathname.startsWith('/assets/aistudio/')) {
    return /\.(png|jpe?g|pdf|svg)$/i.test(pathname);
  }
  return false;
}

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith('karke-portfolio-media-') &&
                key !== CACHE_VERSION,
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (!isCacheableMediaRequest(event.request)) return;

  event.respondWith(
    caches.open(CACHE_VERSION).then(async (cache) => {
      const cached = await cache.match(event.request);
      if (cached) {
        return cached;
      }

      try {
        const response = await fetch(event.request);
        const contentType = response.headers.get('content-type') || '';
        const isSafeAssetResponse =
          response &&
          response.ok &&
          response.type === 'basic' &&
          !contentType.toLowerCase().includes('text/html');

        if (isSafeAssetResponse) {
          void cache.put(event.request, response.clone());
        }
        return response;
      } catch {
        return Response.error();
      }
    }),
  );
});
