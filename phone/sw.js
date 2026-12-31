/* Keeps the planner itself on the phone, so it opens without signal. A new version is fetched whole, and only then takes the place of the old one.
   Reminders arrive here too, and pressing one opens the planner on what it is about */
const MARK = '__MARK__', FILES = ['__FILES__'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(MARK).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((n) => n.startsWith('phone-') && n !== MARK).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url), home = new URL(self.registration.scope); if (e.request.method !== 'GET' || u.origin !== home.origin || !u.pathname.startsWith(home.pathname)) return;
  const file = u.pathname.slice(home.pathname.length); if (file.startsWith('api/')) return;   /* what is exchanged with the PC is never kept here */
  e.respondWith(caches.open(MARK).then(async (c) => (await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })) || fetch(e.request)));
});
/* a reminder: { notification: { title, body }, open, id }, as shared/push.js makes it. An iPhone wants every message shown, so there is always one, even when it cannot be read.
   The helper is told that one came, so the PC can warn when they stop coming */
const kept = (name) => new Promise((yes) => { const r = indexedDB.open('planner', 1); r.onupgradeneeded = () => r.result.createObjectStore('kept'); r.onerror = () => yes(null); r.onsuccess = () => { const g = r.result.transaction('kept').objectStore('kept').get(name); g.onsuccess = () => { r.result.close(); yes(g.result); }; g.onerror = () => yes(null); }; });
const came = async () => { try { const link = await kept('link'); if (link) await fetch('api/phone', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + link.pass }, body: '{"came":true}' }); } catch { /* no signal: the next one will tell */ } };
self.addEventListener('push', (e) => {
  let m = null; try { m = e.data?.json(); } catch { /* not ours */ } const text = (x, n) => (typeof x === 'string' ? x.slice(0, n) : ''), n = m?.notification, title = text(n?.title, 200);
  e.waitUntil(Promise.all([came(), self.registration.showNotification(title || 'A reminder', { body: text(n?.body, 1000) || (title ? '' : 'Open the planner to see it.'), icon: 'icon-192.png', data: { open: text(m?.open, 200) } })]));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close(); const open = e.notification.data?.open || '';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((all) => { const w = all.find((c) => c.url.startsWith(self.registration.scope)); if (w) { w.postMessage({ open }); return w.focus(); } return self.clients.openWindow('./' + (open ? '#' + encodeURI(open) : '')); }));
});
