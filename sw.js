/* Có mạng thì lấy bản mới nhất, mất mạng thì dùng bản đã lưu. */
const CACHE = 'so-chi-tieu-v3';
const FILES = ['./', 'app.css?v=3', 'app.js?v=3', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-180.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('so-chi-tieu-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => store(e.request, r))));
  } else if (url.origin === location.origin) {
    e.respondWith(fetch(url.href, { cache: 'no-cache' }).then(r => store(e.request, r))
      .catch(async () => await caches.match(e.request, { ignoreSearch: true })
        || (e.request.mode === 'navigate' && await caches.match('./')) || Response.error()));
  }
});

async function store(req, res) {
  if (res.ok || res.type === 'opaque') {
    const c = await caches.open(CACHE);
    await c.put(req, res.clone());
  }
  return res;
}
