// Lets the installed game open without internet. The newest version always wins when there is a connection;
// the saved copy is used only if the network fails or takes over 4 seconds.
// Other games share this web address, so only ever touch caches that start with our own name.
const CACHE = 'orchard-run-1';
const FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('orchard-run-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const { request: r } = e;
  if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope)) return;
  const saved = async () => (await caches.open(CACHE)).match(r.mode === 'navigate' ? './' : r, { ignoreSearch: true });
  const fresh = fetch(r, { cache: 'no-cache' }).then(async (res) => {
    if (res.ok) await (await caches.open(CACHE)).put(r.mode === 'navigate' ? './' : r, res.clone());
    return res;
  });
  e.waitUntil(fresh.catch(() => {}));
  const slow = new Promise((go) => setTimeout(go, 4000)).then(saved);
  e.respondWith(Promise.race([fresh, slow.then((s) => s || fresh)]).catch(async () => (await saved()) || Response.error()));
});
