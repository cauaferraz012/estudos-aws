/* AWS ACADEMY — service worker: offline-first cache of the app shell and content bundles.
   VERSION is rewritten by tools/build.mjs whenever the content changes. */
const VERSION = 'awsa-20261208111109';
const CORE = [
  './', 'AWS_ACADEMY.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png',
  'assets/css/app.css', 'assets/fonts/archivo-latin.woff2', 'assets/fonts/archivo-latin-ext.woff2',
  'assets/js/core.js', 'assets/js/engine.js', 'assets/js/sync.js', 'assets/js/ui.js', 'assets/js/app.js',
  'assets/js/views/dashboard.js', 'assets/js/views/exams.js', 'assets/js/views/bank.js', 'assets/js/views/concepts.js',
  'assets/js/views/flashcards.js', 'assets/js/views/performance.js', 'assets/js/views/plan.js', 'assets/js/views/misc.js',
  'data/meta.js', 'data/glossary.js',
  'data/clf-questions.js', 'data/clf-flashcards.js', 'data/clf-concepts.js',
  'data/aif-questions.js', 'data/aif-flashcards.js', 'data/aif-concepts.js',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('awsa-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Same-origin GET: serve from cache, refresh the cache in the background (stale-while-revalidate).
// Navigations fall back to the cached app page when offline.
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // external links (AWS docs) go to the network as usual
  if (req.mode === 'navigate') {
    // only a successful app page refreshes the cached copy: a 404 or error page must never replace it
    event.respondWith(fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put('AWS_ACADEMY.html', copy)); } return res; }).catch(() => caches.match('AWS_ACADEMY.html')));
    return;
  }
  event.respondWith(caches.open(VERSION).then(cache => cache.match(req, { ignoreSearch: true }).then(hit => {
    const net = fetch(req).then(res => { if (res && res.ok) cache.put(req, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  })));
});
