// Offline support. Own files: network first (3s limit), then the saved copy, so updates arrive at once.
const V = 'deenora-app-v1', FONTS = 'deenora-fonts-v1';
importScripts('precache.js');
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(self.PRECACHE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => /^deenora-(app|fonts)-/.test(k) && k !== V && k !== FONTS).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(caches.open(FONTS).then(async (c) => (await c.match(e.request)) || fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; })));
    return;
  }
  if (u.origin !== location.origin) return; // API calls manage their own caching
  e.respondWith((async () => {
    const c = await caches.open(V), saved = () => c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; });
    net.catch(() => {});
    try { return await Promise.race([net, new Promise((_, no) => setTimeout(() => no(new Error('slow')), 3000))]); }
    catch { return (await saved()) || (e.request.mode === 'navigate' && (await c.match('./'))) || net; }
  })());
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL('./#/' + (e.notification.data?.route || 'home'), self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ws) => { const w = ws.find((x) => x.url.startsWith(self.registration.scope)); return w ? w.focus().then((x) => x.navigate(url)).catch(() => {}) : self.clients.openWindow(url); }));
});
