/* Service worker: guarda o app no aparelho para abrir sem internet.
 * Arquivos do app: responde do cache e atualiza em segundo plano (a versão nova aparece na próxima abertura).
 * Páginas: tenta a rede primeiro e cai no cache se estiver offline.
 * Troque VERSION se mudar a lista de arquivos abaixo. */
const VERSION = 'v1';
const CACHE = 'calculadora-' + VERSION;

const SHELL = [
  './',
  'index.html',
  'style.css',
  'calc.js',
  'config.js',
  'storage-idb.js',
  'storage-api.js',
  'storage.js',
  'app.js',
  'pwa.js',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
  'fonts/chivo-mono-latin-400-normal.woff2',
  'fonts/chivo-mono-latin-600-normal.woff2',
  'fonts/familjen-grotesk-latin-500-normal.woff2',
  'fonts/familjen-grotesk-latin-700-normal.woff2',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('calculadora-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function fromNetworkThenCache(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch (err) {
    return (await cache.match(request, { ignoreSearch: true })) || (await cache.match('index.html'));
  }
}

async function fromCacheThenRefresh(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request, { ignoreSearch: true });
  const refresh = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => null);
  if (cached) return cached;
  return (await refresh) || Response.error();
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.includes('/api/')) return;

  event.respondWith(request.mode === 'navigate' ? fromNetworkThenCache(request) : fromCacheThenRefresh(request));
});
