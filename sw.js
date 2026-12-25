// Có mạng thì luôn lấy bản mới; mất mạng thì dùng bản đã lưu.
const CACHE = 'lich-lam-2';
const FILES = ['./', 'css/style.css', 'js/app.js', 'js/calc.js', 'js/store.js', 'js/wallpaper.js', 'icon.svg', 'icon.png', 'manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  // github.io dùng chung cho mọi dự án của bạn, nên chỉ xoá cache của app này.
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('lich-lam-') && k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return r;
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) ?? Response.error()));
});
