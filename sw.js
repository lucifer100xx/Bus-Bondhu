/* বাসবন্ধু (BusBondhu) — service worker: অফলাইনে অ্যাপ শেল ও রুটের তথ্য
   App shell cache-first, navigation network-first with offline fallback.
   Bump CACHE_VERSION on every deploy that changes shell files. */
'use strict';

var CACHE_VERSION = 'v5';
var SHELL_CACHE = 'busbondhu-shell-' + CACHE_VERSION;
var RUNTIME_CACHE = 'busbondhu-runtime-' + CACHE_VERSION;
var KEEP_CACHES = [SHELL_CACHE, RUNTIME_CACHE];

var SHELL_FILES = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/css/style.css',
  '/js/data.js',
  '/js/app.js',
  '/assets/leaflet.css',
  '/assets/leaflet.js',
  '/assets/favicon.webp',
  '/assets/icon-192.png',
  '/assets/icon-512.png',
  '/assets/theme-cream-bus-hero.webp',
  '/assets/theme-dark-map.webp'
];

/* Runtime cache caps so map tiles / fonts cannot grow without bound. */
var RUNTIME_LIMITS = { tiles: 300, fonts: 40, other: 60 };

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then(function (cache) { return cache.addAll(SHELL_FILES); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (names) {
        return Promise.all(names.map(function (name) {
          if (name.indexOf('busbondhu-') === 0 && KEEP_CACHES.indexOf(name) === -1) {
            return caches.delete(name);
          }
          return null;
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

function trimCache(cache, limit) {
  return cache.keys().then(function (keys) {
    var excess = keys.length - limit;
    if (excess <= 0) return null;
    var deletions = [];
    for (var i = 0; i < excess; i++) deletions.push(cache.delete(keys[i]));
    return Promise.all(deletions);
  }).catch(function () { return null; });
}

function putInCache(cacheName, request, response, limit) {
  if (!response || (response.status !== 200 && response.type !== 'opaque')) return;
  var copy = response.clone();
  caches.open(cacheName).then(function (cache) {
    return cache.put(request, copy).then(function () {
      if (limit) return trimCache(cache, limit);
      return null;
    });
  }).catch(function () { /* quota / private mode: offline cache is best-effort */ });
}

/* Navigation: fresh page when online, cached page/shell when offline.
   Only the app shell itself may refresh '/index.html' in the shell cache —
   a static route page (/route/…) must never overwrite it. Route pages are
   runtime-cached under their own URL so a visited one works offline. */
function handleNavigation(request) {
  var pathname = '/';
  try { pathname = new URL(request.url).pathname; } catch (e) { /* keep '/' */ }
  return fetch(request).then(function (response) {
    if (pathname === '/' || pathname === '/index.html') {
      putInCache(SHELL_CACHE, '/index.html', response);
    } else if (pathname.indexOf('/route/') === 0) {
      putInCache(RUNTIME_CACHE, request, response, RUNTIME_LIMITS.other);
    }
    return response;
  }).catch(function () {
    return caches.match(request, { ignoreSearch: true }).then(function (cached) {
      return cached || caches.match('/index.html') || caches.match('/');
    });
  });
}

/* Same-origin static files: cache-first, then network (and refresh cache). */
function handleStatic(request) {
  return caches.match(request, { ignoreSearch: true }).then(function (cached) {
    var network = fetch(request).then(function (response) {
      putInCache(SHELL_CACHE, request, response);
      return response;
    }).catch(function () { return cached; });
    return cached || network;
  });
}

/* Cross-origin (map tiles, Google Fonts): cache-first runtime cache,
   so already-seen map areas and fonts keep working offline. */
function handleCrossOrigin(request, limit) {
  return caches.open(RUNTIME_CACHE).then(function (cache) {
    return cache.match(request).then(function (cached) {
      if (cached) return cached;
      return fetch(request).then(function (response) {
        putInCache(RUNTIME_CACHE, request, response, limit);
        return response;
      });
    });
  });
}

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url;
  try { url = new URL(request.url); } catch (e) { return; }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(request));
    return;
  }

  if (url.origin === self.location.origin) {
    /* Never serve a stale service worker / manifest from cache. */
    if (url.pathname === '/sw.js' || url.pathname === '/manifest.webmanifest') {
      event.respondWith(fetch(request).catch(function () {
        return caches.match(request, { ignoreSearch: true });
      }));
      return;
    }
    event.respondWith(handleStatic(request));
    return;
  }

  if (url.hostname === 'tile.openstreetmap.org') {
    event.respondWith(handleCrossOrigin(request, RUNTIME_LIMITS.tiles));
  } else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(handleCrossOrigin(request, RUNTIME_LIMITS.fonts));
  }
  /* Any other cross-origin request goes straight to the network. */
});
