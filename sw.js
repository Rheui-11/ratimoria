/* Ratimoria PWA alpha — cache-first service worker.
   更新を配布するときは CACHE_VERSION を上げること (例: ratimoria-alpha-v2)。
   古いキャッシュは activate 時に削除され、新しい資産が取り直される。 */
const CACHE_VERSION = 'ratimoria-alpha-v1';
const RUNTIME_CACHE = CACHE_VERSION + '-runtime';

/* サブパス (ユーザー名.github.io/リポジトリ名/) でも動くよう、すべて相対指定 */
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key !== CACHE_VERSION && key !== RUNTIME_CACHE)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          /* ローカル資産・外部フォント (Google Fonts) ともに、
             初回オンライン取得時にランタイムキャッシュへ保存する */
          if (response && (response.status === 200 || response.type === 'opaque')) {
            const copy = response.clone();
            caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => {
          /* オフラインで未キャッシュの画面遷移はトップへフォールバック */
          if (request.mode === 'navigate') {
            return caches.match('./index.html', { ignoreSearch: true });
          }
          return Response.error();
        });
    })
  );
});
