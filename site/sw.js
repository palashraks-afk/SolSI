// Offline copy: always try the network first, fall back to the last good copy.
const CACHE = "fr-v1";
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).hostname === "tile.openstreetmap.org") return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok){ const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; }).catch(() => caches.match(e.request)));
});
