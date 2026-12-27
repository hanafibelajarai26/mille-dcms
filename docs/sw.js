/* Service worker Mille DCMS (gas-pwa-github + turbo2 §4.7)
 * - Aset statis: cache dulu, segarkan di latar.
 * - Navigasi: jaringan dulu, cadangan index.html dari cache (offline).
 * - API Google Apps Script TIDAK PERNAH di-cache.
 * Naikkan VERSI setiap rilis (otomatis lewat tools/build.js). */
const VERSI = '2.1.0';
const CACHE = 'mdcms-' + VERSI;
const ASET = [
  './', './index.html', './manifest.json', './css/app.css',
  './js/config.js', './js/ikon.js', './js/logika.js', './js/inti.js', './js/shell.js', './js/halaman.js', './js/halaman2.js', './js/qr.js', './js/kwitansi.js', './js/halaman3.js', './js/ai-setup.js', './js/integrasi.js', './js/tanya.js', './js/inbox.js', './js/bendahara.js',
  './icons/icon-192.png', './icons/icon-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASET.map(u => new Request(u, { cache: 'reload' })))).catch(() => { }));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (/script\.google(usercontent)?\.com$/.test(url.hostname)) return;          // API: langsung ke jaringan
  if (url.origin !== location.origin && !/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put('./index.html', c)); return r; })
      .catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: url.origin === location.origin }).then(hit => {
    const jaringan = fetch(req).then(r => { if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); } return r; }).catch(() => hit);
    return hit || jaringan;
  }));
});
