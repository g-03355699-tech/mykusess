// MyKUSESS service worker — naikkan nombor VERSI setiap kali ubah fail
const VERSI = "mykusess-v1.1.0";
const FAIL = ["/", "/index.html", "/config.js", "/manifest.json", "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSI).then(c => c.addAll(FAIL)));
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== VERSI).map(n => caches.delete(n)))));
  self.clients.claim();
});

// Network dahulu (supaya config.js sentiasa terkini), cache jika offline
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then(r => { const salin = r.clone(); caches.open(VERSI).then(c => c.put(e.request, salin)); return r; })
      .catch(() => caches.match(e.request))
  );
});
