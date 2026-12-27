/* EngliVerse service worker — offline shell + cached lessons. Never caches API/auth calls. */
const V = 'ev-v1';
const SHELL = ['./', './index.html', './config.js', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];
const CDN = ['cdn.jsdelivr.net', 'cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
function swr(req) {
  return caches.open(V).then((c) => c.match(req).then((hit) => {
    const net = fetch(req).then((r) => { if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
}
function networkFirst(req) {
  return fetch(req).then((r) => { if (r && r.ok) { const cp = r.clone(); caches.open(V).then((c) => c.put(req, cp)); } return r; })
    .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')));
}
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.hostname.endsWith('supabase.co') || u.pathname.includes('/functions/v1/') || u.pathname.includes('/auth/v1/')) return; // always live
  if (u.origin === self.location.origin) {
    if (u.pathname.includes('/data/')) { e.respondWith(swr(req)); return; }
    e.respondWith(networkFirst(req)); return;
  }
  if (CDN.some((h) => u.hostname === h)) e.respondWith(swr(req));
});
