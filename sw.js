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
// A reminder signal carries only its minute; the words were saved on this device by services/push.js
self.addEventListener('push', (e) => { e.waitUntil((async () => {
  let at = 0; try { at = e.data.json().at; } catch { /* no data */ }
  let xs = []; try { xs = (await (await (await caches.open('deenora-plan')).match('plan')).json())[at] || []; } catch { /* no plan saved */ }
  if (!xs.length) xs = [{ title: 'DEENORA', body: 'Open DEENORA to see today’s plan.', route: 'home' }];
  await Promise.all(xs.map((x, i) => self.registration.showNotification(x.test ? 'Reminders are working' : x.title, { body: x.test ? 'DEENORA can reach you even when it is closed.' : x.body, icon: 'assets/img/icon-192.png', badge: 'assets/img/badge-96.png', tag: 'deenora-' + at + '-' + i, data: { route: x.route } })));
})()); });
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL('./#/' + (e.notification.data?.route || 'home'), self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ws) => { const w = ws.find((x) => x.url.startsWith(self.registration.scope)); return w ? w.focus().then((x) => x.navigate(url)).catch(() => {}) : self.clients.openWindow(url); }));
});
