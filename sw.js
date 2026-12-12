// Ambrose Scorer offline support. Bump CACHE_VERSION on every app update.
var CACHE_VERSION = 'ambrose-v11';
var IMG_CACHE = 'ambrose-img';
var FILES = ['/', '/index.html', '/manifest.webmanifest', '/favicon.ico', '/favicon-48.png', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE_VERSION).then(function (c) { return c.addAll(FILES); }));
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE_VERSION && k !== IMG_CACHE; }).map(function (k) { return caches.delete(k); }));
  }));
  self.clients.claim();
});

self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (req.mode === 'navigate') {
    // Network first so updates arrive; fall back to the saved copy when offline.
    e.respondWith(fetch(req).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE_VERSION).then(function (c) { c.put('/index.html', copy); });
      return res;
    }).catch(function () { return caches.match('/index.html'); }));
    return;
  }
  if (/^\/hole-\d+\.(jpe?g|png|webp)$/i.test(url.pathname)) {
    // Hole photos: show the saved copy fast, refresh it in the background.
    e.respondWith(caches.open(IMG_CACHE).then(function (c) {
      return c.match(req).then(function (hit) {
        var net = fetch(req).then(function (res) { if (res.ok) c.put(req, res.clone()); return res; }).catch(function () { return hit; });
        return hit || net;
      });
    }));
    return;
  }
  e.respondWith(caches.match(req).then(function (hit) { return hit || fetch(req); }));
});
