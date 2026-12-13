// Offline copy of the core pages: network first, last good copy when offline.
// Only this site's own files are stored; map tiles and libraries from other hosts are not.
const CACHE = "fr-v26";
const CORE = [
  "./find.html",
  "./first-aid.html",
  "./devices.html",
  "./tutorial.html",
  "./replay.html",
  "./data/compare.json",
  "./data/route.json",
  "./assets/css/replay.css",
  "./assets/js/aed-replay.js",
  "./assets/js/replay-model.js",
  "./assets/js/story-scroll.js",
  "./assets/js/street-story.js",
  "./assets/js/street-scene.js",
  "./assets/js/gl.js",
  "./vendor/three/three.module.min.js",
  "./assets/js/tutorial.js",
  "./assets/js/tutorial-art.js",
  "./assets/js/devices.js",
  "./assets/js/aliases.js",
  "./assets/js/declutter.js",
  "./assets/css/devices.css",
  "./assets/js/first-aid.js",
  "./assets/js/card-view.js",
  "./assets/js/equipment-viewer.js",
  "./assets/js/equipment-models.js",
  "./",
  "./index.html",
  "./assets/js/help.js",
  "./assets/js/help-cards.js",
  "./assets/js/help-speech.js",
  "./assets/js/assessment.js",
  "./assets/js/journey.js",
  "./assets/js/triage.js",
  "./assets/js/brain.js",
  "./assets/js/directory-evidence.js",
  "./assets/js/match.js",
  "./assets/css/help.css",
  "./assets/css/reel.css",
  "./data/region-index.json",
  "./data/areas.json",
  "./assets/css/style.css",
  "./assets/css/interface.css",
  "./assets/js/find.js",
  "./assets/js/map.js",
  "./assets/js/facility-leads.js",
  "./data/facility-policy.json",
  "./data/facility-index.json",
  "./data/map-land.json",
  "./vendor/maplibre/maplibre-gl.js",
  "./vendor/maplibre/maplibre-gl.css",
  "./assets/js/world.js",
  "./assets/js/shell.js",
  "./assets/js/icons.js",
  "./assets/js/store.js",
  "./assets/js/chance.js",
  "./assets/js/route.js",
  "./assets/js/walk.js",
  "./assets/js/us-location.js",
  "./data/us-states.json",
  "./data/us-places.json",
  "./data/us-zips.json",
  "./field.html",
  "./assets/js/field.js",
  "./assets/logo.svg",
  "./guide.html",
  "./assets/css/guide.css",
  "./assets/js/guide.js",
  "./assets/js/cards.js",
  "./assets/js/session.js",
  "./assets/js/reel.js",
  "./data/guide.json",
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)));
});

self.addEventListener("activate", event => event.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE && /^fr-(?:v\d+|integration-v\d+)$/.test(key))
    .map(key => caches.delete(key)))).then(() => self.clients.claim()),
));

async function networkFirst(request, url) {
  const cache = await caches.open(CACHE);
  const cacheKey = request.mode === "navigate" ? new URL(url.pathname, url) : request;
  try {
    const response = await fetch(request);
    if (response.ok) {
      await cache.put(cacheKey, response.clone()).catch(() => {});
    } else if (response.status >= 500) {
      throw new Error("Server unavailable");
    }
    return response;
  } catch {
    const cached = await cache.match(cacheKey);
    if (cached) return cached;
    if (request.mode === "navigate") {
      const scope = new URL(self.registration.scope);
      const page = url.pathname === scope.pathname ? "index.html" : url.pathname.slice(scope.pathname.length);
      if (page === "index.html" || page === "find.html" || page === "first-aid.html" || page === "devices.html") {
        const fallback = await cache.match(new URL(page, scope));
        if (fallback) return fallback;
      }
    }
    return new Response("This resource is unavailable offline.", { status: 503 });
  }
}

self.addEventListener("fetch", event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  event.respondWith(networkFirst(request, url));
});
