// MyKUSESS service worker — samakan VERSI dengan PORTAL.versi dalam config.js
const VERSI = "mykusess-v1.35.11";
const FAIL = ["/", "/index.html", "/css/style.css", "/config.js", "/firebase-config.js", "/manifest.json",
  "/assets/ikon-mykusess-128.png", "/assets/logo-bulat-128.png", "/icons/mykusess-192.png", "/icons/mykusess-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSI).then(c => c.addAll(FAIL)));
  self.skipWaiting();
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== VERSI).map(n => caches.delete(n)))));
  self.clients.claim();
});
// Rangkaian dahulu (sentiasa terkini), cache jika offline. Hanya fail portal sendiri.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then(r => { const salin = r.clone(); caches.open(VERSI).then(c => c.put(e.request, salin)); return r; })
      .catch(() => caches.match(e.request))
  );
});
