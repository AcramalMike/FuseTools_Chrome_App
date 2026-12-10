// Fuse Tools moved. This last service worker replaces the old offline copy: it deletes the
// cached app, and every page of the old address then shows the "Fuse Tools has moved" page.
self.addEventListener("install", e => self.skipWaiting());
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) await caches.delete(k);
    await self.clients.claim();
    for (const c of await self.clients.matchAll({ type: "window" })) c.navigate(c.url.replace(/[^/]*$/, "") + "index.html");
  })());
});
self.addEventListener("fetch", e => {
  if (e.request.mode === "navigate") e.respondWith(fetch(new URL("index.html", self.registration.scope), { cache: "no-store" }));
});
