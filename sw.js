// Offline add-on for the WWK field app (https://wwk-researchteam.github.io/field-app/).
// Added by "C:\WWK Field App Sync\Sync field app to GitHub.ps1" on every upload; the app on R: is untouched.
// Set up 11/12/2026; hardened the same day (version 2).
//
// With signal: fetch the newest app first (so updates still arrive), check it really is the app, and keep a copy.
// With no signal, a connection too weak to answer within a few seconds, or a wifi login page / error page
// in place of the app: open the kept copy instead.
// It only stores the app itself. Trip data stays where the app already keeps it (in Chrome on the tablet).

const CACHE = 'wwk-field-app';
const WAIT_MS = 4000;          // how long to wait for the network before using the kept copy
const MARKER = 'offline add-on, added on upload'; // text the upload puts in every published copy of the app

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const res = await fetch('./index.html', { cache: 'no-store' });
    const text = await res.clone().text();
    // Only install if what came back is really the app. Otherwise fail, and try again on the next visit.
    if (!res.ok || res.redirected || !text.includes(MARKER)) throw new Error('not the app');
    const cache = await caches.open(CACHE);
    await cache.put('./index.html', res.clone());
    await cache.put('./', res);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') event.respondWith(page(req));
});

async function page(req) {
  const cache = await caches.open(CACHE);
  const kept = (await cache.match('./index.html')) || (await cache.match('./'));
  let res;
  try {
    res = await Promise.race([
      fetch(req, { cache: 'no-store' }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('slow')), WAIT_MS))
    ]);
  } catch (e) {
    if (kept) return kept;
    throw e;
  }
  // Accept a fresh copy only if it is genuinely the app: a 200 from our own address, not a redirect
  // (wifi login pages redirect), and containing the upload's marker. Anything else: use the kept copy.
  try {
    const type = res.headers.get('content-type') || '';
    if (res.ok && !res.redirected && type.includes('text/html')) {
      const text = await res.clone().text();
      if (text.includes(MARKER)) {
        await cache.put('./index.html', res.clone());
        await cache.put('./', res.clone());
        return res;
      }
    }
  } catch (e) { /* fall through to the kept copy */ }
  return kept || res;
}
