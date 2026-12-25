// The app's shell, kept on the phone: the page, its code, its pictures and its type. Nothing private passes through here:
// calls to Diane, the database, places and weather go straight to the network.
const CACHE = "diane-1";
const MAX = 120;
const ANY = { ignoreVary: true }; // the same file, whoever asked for it first

self.addEventListener("install", (ev) => {
  ev.waitUntil((async () => {
    const cache = await caches.open(CACHE), page = await fetch("/", { cache: "no-cache" });
    if (!page.ok) return;
    const html = await page.clone().text();
    await cache.put("/", page);
    await cache.addAll([...new Set(html.match(/\/assets\/[^"']+/g) ?? [])]);
    self.skipWaiting();
  })());
});
self.addEventListener("activate", (ev) => {
  ev.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function keep(req, res) {
  if (!res.ok) return res;
  const cache = await caches.open(CACHE);
  await cache.put(req, res.clone());
  const keys = await cache.keys(); // oldest first
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX))) if (new URL(k.url).pathname !== "/") await cache.delete(k);
  return res;
}

self.addEventListener("fetch", (ev) => {
  const req = ev.request, url = new URL(req.url);
  if (req.method !== "GET") return;
  // The page: the newest one, or the kept one when there's no connection.
  if (req.mode === "navigate" && url.origin === location.origin) {
    ev.respondWith(fetch(req).then((r) => (url.pathname === "/" ? keep("/", r) : r)).catch(async () => (await caches.match("/", ANY)) ?? Response.error()));
    return;
  }
  // Files whose name changes when they do, and pictures that never change: the kept one first.
  const mine = url.origin === location.origin && /^\/(assets|plants|tarot|icons|cutout)\//.test(url.pathname);
  const type = url.host === "fonts.googleapis.com" || url.host === "fonts.gstatic.com";
  if (mine || type) ev.respondWith(caches.match(req, ANY).then((hit) => hit ?? fetch(req).then((r) => keep(req, r))));
});

// Reminders for the lucid dreaming practice. The words come from the server and never from the journal.
self.addEventListener("push", (ev) => {
  let d = {}; try { d = ev.data.json(); } catch { /* an empty one still has to show something */ }
  ev.waitUntil(self.registration.showNotification("Diane", { body: d.body || "✦", tag: d.tag || "diane", renotify: true, icon: "/icons/icon-192.png", data: { to: d.to || "/" } }));
});
self.addEventListener("notificationclick", (ev) => {
  ev.notification.close();
  const to = new URL(ev.notification.data?.to || "/", location.origin).href;
  ev.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: "window", includeUncontrolled: true }))[0];
    if (!open) return self.clients.openWindow(to);
    await open.focus(); open.postMessage({ go: new URL(to).hash });
  })());
});
