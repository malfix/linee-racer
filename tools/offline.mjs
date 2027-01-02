// Offline play and updates, checked in a real browser against a server that
// behaves like GitHub Pages (base path, real 404s, ten minutes of HTTP cache).
//
// Usage: node tools/offline.mjs      (npm run offline; after `npx vite build`)
// Chrome: the one installed on the machine, or the executable named by CHROME.
//
// The build in dist/ is copied to a temporary folder and served from there,
// so the "deploy" of the last check can rewrite files without touching dist/.
//  1. one visit, then no connection: the menu starts
//  2. still offline, a race that was never opened online: it starts, with the
//     physical engine sound (its worklet is a separate file); and the game in
//     English, whose texts are a chunk the Italian visit did not download
//  3. a visit to a missing page does not replace the stored start page
//  4. after a deploy the old cache is gone and files with a fixed name
//     (the manifest) are the new ones
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DIST, builtBase, launch, serve } from './browser.mjs';

const copy = mkdtempSync(join(tmpdir(), 'linee-racer-offline-'));
cpSync(DIST, copy, { recursive: true });
const server = await serve(copy, builtBase(DIST));
const BASE = server.url;
const failures = [];
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  (${detail})` : ''}`);
  if (!ok) failures.push(name);
};

// one browser per scenario: each starts from an empty profile
const browsers = [];
const newPage = async () => {
  const browser = await launch();
  browsers.push(browser);
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await context.addInitScript(() => { try { localStorage.setItem('linee-racer:lingua', 'it'); } catch { /* no storage */ } });
  const page = await context.newPage();
  const failed = [];
  const open = new Set();
  page.on('request', (r) => open.add(r));
  page.on('requestfinished', (r) => open.delete(r));
  page.on('requestfailed', (r) => { open.delete(r); failed.push(`${r.url().replace(BASE, '')} ${r.failure()?.errorText ?? ''}`.trim()); });
  /**
   * Waits until the page has asked for nothing for 300 ms and everything it asked for has ended, well or badly: a page
   * left earlier cancels what it was loading ahead (the cards beside the one shown), and that is no failure of the game.
   * Not waitForLoadState('networkidle'): that comes once per document, so after a pause it no longer waits for anything.
   * A request still open after 20 s (the game gives up on a file after 8 s, twice) counts as failed.
   */
  const quiet = async () => {
    let calm = 0;
    for (const end = Date.now() + 20000; calm < 6 && Date.now() < end;) {
      await page.waitForTimeout(50);
      calm = open.size ? 0 : calm + 1;
    }
    if (calm < 6) failed.push(...[...open].map((r) => `${r.url().replace(BASE, '')} never ended`));
  };
  return { context, page, failed, quiet };
};
const menuUp = async (page) => { try { await page.waitForSelector('.logo', { timeout: 8000 }); return true; } catch { return false; } };
/** the caches of the origin: name → stored paths */
const stored = (page) => page.evaluate(async () => {
  const out = {};
  for (const name of await caches.keys()) out[name] = (await (await caches.open(name)).keys()).map((r) => new URL(r.url).pathname);
  return out;
});
/** the worker of the build being served: its cache name and how many files it stores */
const expected = () => {
  const sw = readFileSync(join(copy, 'sw.js'), 'utf8');
  return { cache: sw.match(/^const CACHE = '([^']+)';$/m)?.[1], files: JSON.parse(sw.match(/^const PRECACHE = (\[.*\]);$/m)?.[1] ?? '[]') };
};
/**
 * Waits until the page is controlled by a worker whose cache is complete and
 * is the only one of the game. It looks once a second: asking the cache
 * storage many times a second holds up the very install it is waiting for.
 */
const settled = async (page) => {
  const want = expected();
  for (let i = 0; i < 30; i++) {
    const ok = await page.evaluate(async ({ cache, count }) => {
      if (!navigator.serviceWorker.controller) return false;
      const names = (await caches.keys()).filter((n) => n.startsWith('linee-racer-'));
      return names.length === 1 && names[0] === cache && (await (await caches.open(cache)).keys()).length >= count;
    }, { cache: want.cache, count: want.files.length }).catch(() => false);
    if (ok) return true;
    await page.waitForTimeout(1000);
  }
  return false;
};

try {
  // ---- 1 and 2: one visit, then offline ----
  {
    const { context, page, failed, quiet } = await newPage();
    await page.goto(BASE);
    check('first visit: the menu starts', await menuUp(page));
    const ready = await settled(page);
    const want = expected();
    check('first visit: the whole build is stored', ready, `${want.files.length} files in ${want.cache}`);
    check('the build lists its bundle, the English texts, styles and engine worklet',
      ['index-', 'menu-', 'race-', 'english-', 'engineWorklet-'].every((n) => want.files.some((f) => f.includes(`assets/${n}`))) && want.files.some((f) => f.endsWith('.css')));

    await context.setOffline(true);
    failed.length = 0;
    await page.reload().catch(() => undefined);
    check('offline after one visit: the menu starts', await menuUp(page), failed.length ? `failed: ${failed.join(', ')}` : 'no failed request');

    failed.length = 0;
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${BASE}?nopad&pista=monaco&auto=ferrari-f40&pilota=nauda`).catch(() => undefined);
    const raceUp = await page.waitForFunction(() => window.__lineeDebug && document.querySelector('canvas'), null, { timeout: 20000 }).then(() => true, () => false);
    check('offline: a race never opened online starts', raceUp && !errors.length, errors.join(' | ') || (failed.length ? `failed: ${failed.join(', ')}` : ''));
    await page.keyboard.down('ArrowUp'); // a key starts the audio
    const physical = await page.waitForFunction(() => window.__lineeEnginePhysical?.() === true, null, { timeout: 10000 }).then(() => true, () => false);
    await page.keyboard.up('ArrowUp');
    check('offline: the physical engine sound is available', physical);
    await quiet();

    // so is everything else about it (src/carFiles.ts): the garage goes through cars never shown online, and the
    // two files about all the cars are there for the rankings and the championships
    failed.length = 0;
    await page.goto(`${BASE}?nopad&schermata=auto`).catch(() => undefined);
    const card = () => page.waitForFunction(() => document.querySelector('.car-card.focus .car-cols') && document.querySelector('.car-card.focus svg.draw'), null, { timeout: 8000 }).then(() => true, () => false);
    let cards = await card();
    for (const key of ['ArrowRight', 'PageDown', 'PageDown', 'ArrowDown']) { await page.keyboard.press(key); cards = await card() && cards; }
    await quiet(); // the cards beside the last one too
    check('offline: the garage shows cars never opened online', cards && !failed.length, failed.length ? `failed: ${failed.join(', ')}` : 'no failed request');
    await page.goto(`${BASE}?nopad&schermata=classifiche`).catch(() => undefined);
    const rows = await page.waitForFunction(() => document.querySelectorAll('.ranking tr').length > 10, null, { timeout: 8000 }).then(() => true, () => false);
    await quiet();
    check('offline: the rankings', rows && !failed.length, failed.length ? `failed: ${failed.join(', ')}` : 'no failed request');

    // the look of a car is a file of its own (src/data/carLines): a car never shown online has it too
    failed.length = 0;
    const look = page.waitForResponse((r) => /\/assets\/ferrari-f2004-[^/]+\.json$/.test(r.url()), { timeout: 20000 }).then((r) => r.ok(), () => false);
    await page.goto(`${BASE}?nopad&pista=monaco&auto=ferrari-f2004&pilota=nauda`).catch(() => undefined);
    const drawn = await look;
    const carUp = await page.waitForFunction(() => window.__lineeDebug, null, { timeout: 20000 }).then(() => true, () => false);
    await quiet();
    check('offline: a car with a line model has it', drawn && carUp && !failed.length, failed.length ? `failed: ${failed.join(', ')}` : 'no failed request');

    // the English texts are a chunk the Italian visit never asked for: stored all the same
    failed.length = 0;
    await page.goto(`${BASE}?nopad&stile=simulazione&lang=en`).catch(() => undefined);
    const english = await page.waitForFunction(() => document.body.innerText.includes('QUICK RACE'), null, { timeout: 8000 }).then(() => true, () => false);
    check('offline: the game in English, never shown online, is in English', english, failed.length ? `failed: ${failed.join(', ')}` : 'no failed request');
    await context.close();
  }

  // ---- 3: a missing page must not become the start page ----
  {
    const { context, page } = await newPage();
    await page.goto(BASE);
    await menuUp(page);
    await settled(page);
    const res = await page.goto(`${BASE}docs/AUTO.md`).catch(() => null);
    check('online, a missing page is the real 404', res?.status() === 404, `status ${res?.status()}`);
    await context.setOffline(true);
    await page.goto(BASE).catch(() => undefined);
    const is404 = await page.evaluate(() => !!document.getElementById('not-found')).catch(() => true);
    check('offline after that 404: still the menu', !is404 && await menuUp(page));
    await context.close();
  }

  // ---- 4: a deploy ----
  {
    const { context, page } = await newPage();
    await page.goto(BASE);
    await menuUp(page);
    await settled(page);
    const before = expected().cache;
    // what a new build changes: a fixed-name file, and with it the worker's cache name
    const manifest = join(copy, 'manifest.webmanifest');
    writeFileSync(manifest, readFileSync(manifest, 'utf8').replace('"Linee Racer"', '"Linee Racer v2"'));
    const worker = join(copy, 'sw.js');
    writeFileSync(worker, readFileSync(worker, 'utf8').replace(before, `${before}x2`));

    await page.goto(BASE);
    await menuUp(page);
    // the browser checks the worker by itself after a navigation, but when is
    // its own business: ask now, the check is about what the new worker does
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.update());
    const updated = await settled(page);
    const names = Object.keys(await stored(page)).filter((n) => n.startsWith('linee-racer-'));
    check('after a deploy only the new cache is left', updated && names.length === 1 && names[0] === `${before}x2`, names.join(', '));
    const name = await page.evaluate(async () => (await (await fetch('./manifest.webmanifest')).json()).name);
    check('after a deploy the manifest is the new one', name === 'Linee Racer v2', name);
    await context.close();
  }
} finally {
  for (const b of browsers) await b.close().catch(() => undefined);
  await server.close();
  rmSync(copy, { recursive: true, force: true });
}

console.log(failures.length ? `\nFAILED:\n${failures.join('\n')}` : '\noffline play and updates: all good');
process.exit(failures.length ? 1 : 0);
