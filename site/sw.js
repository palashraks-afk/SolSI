// Offline copy: always try the network first, fall back to the last good copy.
// Map tiles are not stored: there are too many of them, and old ones would mislead.
const CACHE = "fr-v2";
const SKIP = /(^|\.)openfreemap\.org$|(^|\.)openstreetmap\.org$/;
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || SKIP.test(new URL(e.request.url).hostname)) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok){ const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; }).catch(() => caches.match(e.request)));
});
