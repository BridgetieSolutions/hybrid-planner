// Offline support: pages go network-first so updates land; hashed assets are cached for good.
const CACHE = "hybrid-v4";
// First visit: store the page plus every script, style and font it uses, so offline works right away.
async function precache() {
  const cache = await caches.open(CACHE);
  const grab = async (url) => { const r = await fetch(url, { cache: "no-cache" }); if (!r.ok) throw new Error(url); await cache.put(url, r.clone()); return r.text(); };
  const page = new URL("./", self.location).href;
  const html = await grab(page);
  const assets = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => new URL(m[1], page).href);
  await Promise.all(assets.map(async (url) => {
    const text = await grab(url);
    if (url.endsWith(".css")) await Promise.all([...text.matchAll(/url\(["']?([^"')]+\.woff2)["']?\)/g)].map((m) => grab(new URL(m[1], url).href)));
  }));
}
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(precache()); });
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("hybrid-") && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  if (new URL(request.url).searchParams.has("v")) return; // version check: always ask the server
  const save = async (res) => { if (res.ok) (await caches.open(CACHE)).put(request, res.clone()); return res; };
  e.respondWith(request.url.includes("/assets/")
    ? caches.match(request).then((hit) => hit || fetch(request).then(save))
    : fetch(request.mode === "navigate" ? new Request(request.url, { cache: "no-cache" }) : request).then(save).catch(async () => (await caches.match(request)) || Response.error()));
});
