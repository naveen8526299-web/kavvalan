/* KAAVAL Quick Shield Service Worker
 * - Intercepts Web Share Target POST /share-target 100% locally in the browser
 *   so shared messages/URLs/QR images never get uploaded automatically to any server.
 * - Caches app shell assets for offline resilience.
 */

const SHELL_CACHE = 'kaaval-shell-v1';
const SHARE_CACHE = 'kaaval-pending-share-v1';
const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
const MAX_SHARED_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(['/', '/manifest.webmanifest'])).catch(() => {}),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Local Web Share Target handler (POST multipart/form-data)
  if (event.request.method === 'POST' && url.pathname === '/share-target') {
    event.respondWith(
      (async () => {
        try {
          const formData = await event.request.formData();
          const title = String(formData.get('title') || '').slice(0, 500);
          const text = String(formData.get('text') || '').slice(0, 5000);
          const sharedUrl = String(formData.get('url') || '').slice(0, 2048);
          const file = formData.get('qr_image');

          const params = new URLSearchParams();
          params.set('shared', '1');
          if (title) params.set('title', title);
          if (text) params.set('text', text);
          if (sharedUrl) params.set('url', sharedUrl);

          if (file && typeof file === 'object' && 'type' in file && 'size' in file) {
            if (!ALLOWED_IMAGE_TYPES.includes(String(file.type).toLowerCase())) {
              params.set('share_error', 'unsupported_file');
            } else if (file.size > MAX_SHARED_IMAGE_BYTES) {
              params.set('share_error', 'file_too_large');
            } else {
              const cache = await caches.open(SHARE_CACHE);
              await cache.put(
                '/__kaaval_shared_qr__',
                new Response(file, {
                  headers: { 'Content-Type': file.type || 'image/png' },
                }),
              );
              params.set('has_file', '1');
            }
          }

          return Response.redirect(`/check?${params.toString()}`, 303);
        } catch {
          return Response.redirect('/check?shared=1&share_error=parse_failed', 303);
        }
      })(),
    );
    return;
  }

  // Never cache API calls
  if (url.pathname.startsWith('/api/')) {
    return;
  }
});
