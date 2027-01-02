// Performance budget: fails when the game gets heavier than tools/perf-budget.json.
//
// Usage: node tools/perf.mjs [baseUrl] [--write]      (npm run perf)
//   after `npx vite build`. No baseUrl: the build in dist/ is served from here;
//   baseUrl: a server that is already running and serves that same build.
//   Chrome: the one installed on the machine, or the executable named by CHROME.
//
// What is measured, on the heaviest scenes, with the autopilot driving:
//  - peak draw calls / triangles / line segments per frame (all render passes):
//    deterministic, the real guard against scenery growing out of hand
//    (the second or two of the entrance, when the camera comes down from above
//    the whole circuit, are counted apart and shown for information)
//  - CPU cost of the game logic (physics 1 kHz + AI + HUD) per second of
//    driving, in ms: independent of the frame rate (CI renders in software,
//    slowly, and runs more physics steps per frame). CI machines vary, so the
//    budget is loose: 4x this machine, and never under 80 ms per second (8% of
//    a core), since a fast machine would set it too tight for CI. The render call time is
//    shown for information only.
//  - JS size, gzipped: the whole bundle, and what each page really downloads
//    before it is usable (the title screen, a race): the game is split in
//    chunks, so the total alone would neither show nor guard a page's weight
//  - data size, gzipped: what each page downloads about the cars besides its JS
//    (the JSON files of src/carFiles.ts and src/render/lineModels.ts), and the
//    whole download of the service worker (everything the game stores to play
//    offline, JS included). Moving bytes from JS to JSON shows here
// --write rewrites the budget from this run (counts +25%, logic ×4 min 80, sizes +15%), except the sizes of the
// data: their budgets are for the garage to come and are set by hand from a simulated one (tools/simGarage.mjs).
import { existsSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { DIST, gameServer, hermetic, launch } from './browser.mjs';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const write = process.argv.includes('--write');
const server = await gameServer(args[0]);
const base = server.url;
const BUDGET = new URL('./perf-budget.json', import.meta.url);
// qualita=alta: the full picture, always. The automatic choice would give up the glow and
// its passes on a machine that renders slowly (CI does, in software), and the counts with it
const SCENES = [
  { key: 'monaco', url: 'pista=monaco&auto=ferrari-f40&pilota=nauda&demo&qualita=alta' },
  // the car with the most lines of all, inside the budget of the circuit: a drawing must not eat the room of the
  // scenery unseen (tests/lineModels.test.ts checks that this is still the heaviest one)
  { key: 'monaco-heavy', budget: 'monaco', url: `pista=monaco&auto=${process.env.PERF_CAR ?? 'ferrari-550-maranello'}&pilota=nauda&demo&qualita=alta` },
  // from the bonnet: another height over the road, and the front of the car in place of the whole of it
  { key: 'monaco-bonnet', budget: 'monaco', url: `pista=monaco&auto=${process.env.PERF_CAR ?? 'ferrari-550-maranello'}&pilota=nauda&demo&qualita=alta&cam=2` },
  // from high above: far more of the circuit at once, and what would hide the road cut open (src/render/aboveView.ts)
  { key: 'monaco-above', budget: 'monaco', url: `pista=monaco&auto=${process.env.PERF_CAR ?? 'ferrari-550-maranello'}&pilota=nauda&demo&qualita=alta&cam=3` },
  { key: 'monaco-north', budget: 'monaco', url: `pista=monaco&auto=${process.env.PERF_CAR ?? 'ferrari-550-maranello'}&pilota=nauda&demo&qualita=alta&cam=4` },
  { key: 'spa-above', budget: 'spa-race', url: 'pista=spa&auto=ferrari-f40&pilota=nauda&gara=3&qualita=alta&cam=3' },
  { key: 'monza', url: 'pista=monza&auto=ferrari-f40&pilota=nauda&demo&qualita=alta' },
  { key: 'monza-above', budget: 'monza', url: 'pista=monza&auto=ferrari-f40&pilota=nauda&demo&qualita=alta&cam=3' },
  { key: 'spa-race', url: 'pista=spa&auto=ferrari-f40&pilota=nauda&gara=3&qualita=alta' },
];

/** the entry of the budget a scene is held to: its own, or the one it shares */
const budgetKey = (key) => SCENES.find((s) => s.key === key)?.budget ?? key;

/** driving measured in each scene, in the game's own time (ms) */
const DRIVE_MS = 5000;

const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? 0; };

const browser = await launch();
// no service worker: it would download every chunk behind the page's back
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' });
await hermetic(context);
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
/** the hashed JS files the current page has asked for, and the JSON files */
let asked = new Set();
let askedData = new Set();
page.on('request', (r) => { const m = new URL(r.url()).pathname.match(/\/assets\/([^/]+\.js(on)?)$/); if (m) (m[2] ? askedData : asked).add(m[1]); });

const measured = {};
const info = {};
const pages = {};
await page.goto(`${base}?nopad&stile=simulazione`);
await page.waitForSelector('.logo', { timeout: 20000 });
await page.waitForLoadState('networkidle');
pages.menu = asked;
/** the data each page asks for before the player touches anything */
const data = { menu: askedData };
for (const [name, screen, ready] of [
  ['garage', 'auto', '.car-card.focus .car-cols'],
  ['rankings', 'classifiche', '.ranking tr:nth-child(5)'],
  ['championship', 'campionato&i=0', '#champ-plan'],
]) {
  askedData = new Set();
  await page.goto(`${base}?nopad&schermata=${screen}`);
  await page.waitForSelector(ready, { timeout: 20000 });
  await page.waitForLoadState('networkidle');
  data[name] = askedData;
}
for (const s of SCENES) {
  asked = new Set();
  askedData = new Set();
  await page.goto(`${base}?nopad&${s.url}`);
  await page.waitForFunction(() => window.__lineePerf, null, { timeout: 20000 });
  if (s.key === 'monaco') { pages.race = asked; data.race = askedData; }
  // The entrance first: on a machine that renders in software it outlasts any fixed wait, and a
  // measure taken during it reads no draw calls and only the cold start of the logic. Then so
  // many seconds of the game's own time, whatever the frame rate (race: countdown + start).
  await page.waitForFunction(() => window.__lineePerf.calls > 0, null, { timeout: 120000 });
  await page.evaluate(() => { const p = window.__lineePerf; p.logicMs.length = p.renderMs.length = p.dtMs.length = 0; });
  await page.waitForFunction((ms) => window.__lineePerf.dtMs.reduce((x, y) => x + y, 0) >= ms, DRIVE_MS, { timeout: 180000 });
  const p = await page.evaluate(() => ({ ...window.__lineePerf }));
  measured[s.key] = {
    calls: p.calls, triangles: p.triangles, lines: p.lines,
    logicMsPerSec: +((p.logicMs.reduce((a, b) => a + b, 0) / Math.max(1, p.dtMs.reduce((a, b) => a + b, 0))) * 1000).toFixed(1),
  };
  info[s.key] = { renderMedianMs: +pct(p.renderMs, 0.5).toFixed(2), fps: +(1000 / Math.max(1, pct(p.dtMs, 0.5))).toFixed(0), entrance: p.entrance };
}
await browser.close();
await server.close();

const site = pathToFileURL(DIST);
const dist = new URL('assets/', site);
const js = readdirSync(dist).filter((f) => f.endsWith('.js'));
const gzipKb = (files) => +(files.reduce((n, f) => n + gzipSync(readFileSync(new URL(f, dist))).length, 0) / 1024).toFixed(1);
/** a page's own download; unknown names mean the server is not serving dist/ */
const pageKb = (name, files) => {
  const strangers = [...files].filter((f) => !existsSync(new URL(f, dist)));
  if (strangers.length) { errors.push(`${name} page: ${strangers.join(', ')} not in dist/ (is the server serving this build?)`); return 0; }
  return gzipKb([...files]);
};
measured.bundle = { jsGzipKb: gzipKb(js), menuJsGzipKb: pageKb('menu', pages.menu), raceJsGzipKb: pageKb('race', pages.race) };
const precached = JSON.parse(readFileSync(new URL('sw.js', site), 'utf8').match(/^const PRECACHE = (\[.*\]);$/m)[1]);
measured.data = {
  ...Object.fromEntries(Object.entries(data).map(([name, files]) => [`${name}GzipKb`, pageKb(`${name} data`, files)])),
  offlineGzipKb: +(precached.reduce((n, u) => n + gzipSync(readFileSync(new URL(u === './' ? 'index.html' : u, site))).length, 0) / 1024).toFixed(1),
};
for (const [name, files] of Object.entries(data)) if (!files.size) errors.push(`${name}: no data was downloaded (has the measure lost its page?)`);

if (write) {
  const budget = {};
  const { data: dataBudget } = JSON.parse(readFileSync(BUDGET, 'utf8'));
  for (const [k, m] of Object.entries(measured)) {
    if (budgetKey(k) !== k || k === 'data') continue; // no budget of its own, or one set by hand
    budget[k] = Object.fromEntries(Object.entries(m).map(([n, v]) => [n,
      n === 'logicMsPerSec' ? Math.max(80, +(v * 4).toFixed(0)) : n.endsWith('GzipKb') ? +(v * 1.15).toFixed(0) : Math.ceil(v * 1.25)]));
  }
  budget.data = dataBudget;
  writeFileSync(BUDGET, JSON.stringify(budget, null, 2) + '\n');
  console.log('budget written');
}

// a guard that saw nothing must not pass
for (const s of SCENES) if (!(measured[s.key].calls > 0 && measured[s.key].lines > 0)) errors.push(`${s.key}: nothing was measured`);

const budget = JSON.parse(readFileSync(BUDGET, 'utf8'));
const over = [];
console.log('scene         metric            measured     budget');
for (const [k, m] of Object.entries(measured)) {
  for (const [n, v] of Object.entries(m)) {
    const b = budget[budgetKey(k)]?.[n];
    const bad = b !== undefined && v > b;
    if (bad) over.push(`${k}.${n}: ${v} > ${b}`);
    console.log(`${k.padEnd(13)} ${n.padEnd(17)} ${String(v).padStart(10)} ${String(b ?? '—').padStart(10)}${bad ? '  OVER' : ''}`);
  }
}
for (const [k, m] of Object.entries(info)) console.log(`${k.padEnd(13)} (info) render call ${m.renderMedianMs} ms median, ${m.fps} fps`);
for (const [k, m] of Object.entries(info)) if (m.entrance?.calls) console.log(`${k.padEnd(13)} (info) entrance, the whole circuit from above: ${m.entrance.calls} calls, ${m.entrance.triangles} triangles, ${m.entrance.lines} lines at most`);
const menuThree = [...pages.menu].filter((f) => f.startsWith('three-'));
console.log(`menu page  (info) ${pages.menu.size} JS files${menuThree.length ? `, among them ${menuThree.join(', ')}: the title screen still downloads three.js` : ', three.js not among them'}`);
if (errors.length) console.log(`page errors:\n${errors.join('\n')}`);
if (over.length) console.log(`\nOVER BUDGET:\n${over.join('\n')}\n(if the growth is wanted: node tools/perf.mjs --write, and commit the budget)`);
process.exit(over.length || errors.length ? 1 : 0);
