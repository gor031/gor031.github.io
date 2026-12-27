/* 하루 다이어리 — lightweight app-shell service worker (installable standalone app) */
var CACHE_NAME = "haru-diary-v2";
var APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./og.png",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png",
  "./favicon-32.png",
  "./assets/bunny-hero.webp",
  "./assets/mood-good.webp",
  "./assets/mood-calm.webp",
  "./assets/mood-excited.webp",
  "./assets/mood-tired.webp",
  "./assets/mood-thoughtful.webp",
  "./assets/sticker-bear.webp",
  "./assets/sticker-blossom.webp",
  "./assets/sticker-cafe.webp",
  "./assets/sticker-camera.webp"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(APP_SHELL);
    }).catch(function () {
      /* a single missing file should never block installation */
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key.indexOf("haru-diary-") === 0 && key !== CACHE_NAME) return caches.delete(key);
        return null;
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  // Only handle our own files; Google Fonts / jsDelivr go straight to the network.
  if (url.origin !== self.location.origin) return;

  var path = url.pathname;
  var isPage = req.mode === "navigate" || path === "/daily-diary/" || path === "/daily-diary/index.html" || path === "/daily-diary";

  // Network-first for the app page so updates always reflect cleanly; fall back to cache offline.
  if (isPage) {
    event.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put("./index.html", copy); });
        }
        return res;
      }).catch(function () {
        return caches.match("./index.html").then(function (cached) {
          return cached || caches.match("./");
        });
      })
    );
    return;
  }

  // Cache-first with silent background refresh (stale-while-revalidate) for icons & assets.
  event.respondWith(
    caches.match(req).then(function (cached) {
      var network = fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () { return cached; });
      if (cached) {
        event.waitUntil(network.catch(function () {}));
        return cached;
      }
      return network;
    })
  );
});
