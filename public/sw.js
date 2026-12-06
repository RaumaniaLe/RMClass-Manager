// sw.js — Service Worker cho RMClass Manager PWA V.1.5.0 (Chạy Offline đầy đủ + Tự cập nhật khi có mạng)
const CACHE_NAME = 'rmclass-shell-v1.5.0';
const CDN_CACHE_NAME = 'rmclass-cdn-v1.5.0';

const OFFLINE_SHELL = [
  '/',
  '/index.html',
  '/offline.html',
  '/404.html',
  '/manifest.json',
  '/css/main.css',
  '/js/icons.js',
  '/js/firebase-init.js',
  '/js/offline.js',
  '/js/auth.js',
  '/js/app.js',
  '/js/grades.js',
  '/js/videos.js',
  '/js/conduct.js',
  '/js/seating.js',
  '/js/chat.js',
  '/js/forum.js',
  '/js/music.js',
  '/js/entertainment.js',
  '/js/admin.js',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon.svg'
];

const TRUSTED_CDN_HOSTS = new Set([
  'cdnjs.cloudflare.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'cdn.sheetjs.com'
]);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(OFFLINE_SHELL))
      .then(() => self.skipWaiting())
      .catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k !== CDN_CACHE_NAME)
          .map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  const type = event.data?.type;
  if (type === 'SKIP_WAITING') {
    self.skipWaiting();
  } else if (type === 'PRECACHE_SHELL') {
    event.waitUntil(
      caches.open(CACHE_NAME).then((cache) => cache.addAll(OFFLINE_SHELL)).catch(() => {})
    );
  } else if (type === 'CLEAR_CACHE') {
    event.waitUntil(
      caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))).catch(() => {})
    );
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Cache chỉ đọc cho thư viện font/icon CDN khi có mạng để offline vẫn đủ giao diện
  if (url.origin !== self.location.origin) {
    if (!TRUSTED_CDN_HOSTS.has(url.hostname)) return;
    event.respondWith(
      caches.open(CDN_CACHE_NAME).then((cache) =>
        cache.match(req).then((cached) => {
          const networkFetch = fetch(req).then((res) => {
            if (res && (res.status === 200 || res.type === 'opaque')) {
              cache.put(req, res.clone()).catch(() => {});
            }
            return res;
          }).catch(() => cached);
          return cached || networkFetch;
        })
      )
    );
    return;
  }

  // Tuyệt đối không cache API & OTA JSON trong SW (dữ liệu cá nhân do RMClassOffline quản lý riêng theo UID)
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/ota/')) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone)).catch(() => {});
          }
          return res;
        })
        .catch(async () => {
          return (
            (await caches.match(req, { ignoreSearch: true })) ||
            (await caches.match('/')) ||
            (await caches.match('/index.html')) ||
            (await caches.match('/offline.html'))
          );
        })
    );
    return;
  }

  // Tài nguyên tĩnh cùng origin: ưu tiên mạng (luôn nhận bản mới), offline mới lấy từ cache
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }))
  );
});
