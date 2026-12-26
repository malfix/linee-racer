// Service worker: makes Linee Racer playable offline and installable.
//
// This file is a template: the build (vite.config.ts, tools/siteBuild.ts)
// rewrites the two constants below, so every deploy has its own cache name
// and the complete list of its files. Unbuilt, it still works with the
// values written here.
//
// - install: every file of the build is stored at once, all or nothing, so
//   the game starts offline after a single visit (bundle, worklet, icons, the
//   data and the drawing of every car). The hashed files that the build before
//   already stored are copied from there: a deploy costs what it changed
// - activate: the caches of older builds are deleted (only our own: the
//   origin may host other sites)
// - pages (navigations): network first and never the HTTP cache's copy, so a new deploy shows up at once;
//   offline, or when the server fails, the stored page is served (any
//   ?pista=… URL maps to the same page). Pages are never stored at run time:
//   an error page can not replace the game
// - everything else inside the scope: cache first; only Vite's hashed files
//   under assets/ are added as the game loads them
// - other sites and other paths of the origin are left alone
//
// Paths are relative to the worker, so it works under /linee-racer/ too.
const CACHE = 'linee-racer-dev';
const PRECACHE = ['./'];
const PREFIX = 'linee-racer-';

async function store() {
  const c = await caches.open(CACHE);
  const names = (await caches.keys()).filter((k) => k.startsWith(PREFIX) && k !== CACHE);
  const older = await Promise.all(names.map((k) => caches.open(k)));
  const missing = [], had = [];
  for (const u of PRECACHE) {
    let hit;
    // a hashed name is its content: the same name is the same file
    if (u.startsWith('./assets/')) for (const o of older) hit ??= await o.match(u);
    if (hit) had.push([u, hit]); else missing.push(u);
  }
  // hashed files never change: the HTTP cache may answer (the page has just
  // downloaded them); the rest must come from the server
  await c.addAll(missing.map((u) => new Request(u, { cache: u.startsWith('./assets/') ? 'default' : 'reload' })));
  await Promise.all(had.map(([u, res]) => c.put(new Request(u), res)));
}

self.addEventListener('install', (e) => {
  e.waitUntil(store().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const stored = (key) => caches.open(CACHE).then((c) => c.match(key));

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const scope = self.registration.scope;
  if (!req.url.startsWith(scope)) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      // past the HTTP cache (the server is asked whether its copy changed): a page kept
      // from before a deploy would ask for scripts that the new build no longer has
      fetch(req, { cache: 'no-cache' })
        .then((res) => (res.status < 500 ? res : stored('./').then((page) => page ?? res)))
        .catch(() => stored('./').then((page) => page ?? Response.error())),
    );
    return;
  }

  e.respondWith(
    stored(req).then((hit) => hit ?? fetch(req).then((res) => {
      if (res.ok && req.url.startsWith(`${scope}assets/`)) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    })),
  );
});
