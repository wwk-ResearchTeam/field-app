// Offline add-on for the WWK field app (https://wwk-researchteam.github.io/field-app/).
// Added by "C:\WWK Field App Sync\Sync field app to GitHub.ps1" on every upload; the app on R: is untouched.
// Set up 11/12/2026.
//
// With signal: always fetch the newest app first (so updates still arrive), and keep a copy.
// With no signal, or a connection too weak to answer within a few seconds: open the kept copy.
// It only stores the app itself. Trip data stays where the app already keeps it (in Chrome on the tablet).

const CACHE = 'wwk-field-app';
const APP = ['./', './index.html'];
const WAIT_MS = 4000;   // how long to wait for the network at sea before using the kept copy

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(APP.map(u => new Request(u, { cache: 'no-store' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(fromNetworkThenCache(req));
});

async function fromNetworkThenCache(req) {
  const cache = await caches.open(CACHE);
  const isPage = req.mode === 'navigate';
  const key = isPage ? './index.html' : req;
  try {
    const res = await Promise.race([
      fetch(req, { cache: 'no-store' }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('slow')), WAIT_MS))
    ]);
    if (res && res.ok) {
      const copy = res.clone();
      await cache.put(key, copy);
      if (isPage) await cache.put('./', res.clone());
    }
    return res;
  } catch (e) {
    const kept = (await cache.match(key, { ignoreSearch: true })) || (await cache.match('./'));
    if (kept) return kept;
    throw e;
  }
}
