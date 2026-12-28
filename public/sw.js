// Offline support: pages go network-first so updates land; hashed assets are cached for good.
const CACHE = "hybrid-v1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  const save = async (res) => { if (res.ok) (await caches.open(CACHE)).put(request, res.clone()); return res; };
  e.respondWith(request.url.includes("/assets/")
    ? caches.match(request).then((hit) => hit || fetch(request).then(save))
    : fetch(request).then(save).catch(async () => (await caches.match(request)) || Response.error()));
});
