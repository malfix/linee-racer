// Performance budget: fails when the game gets heavier than tools/perf-budget.json.
//
// Usage: node tools/perf.mjs <baseUrl> [--write]
//   (after `npx vite build` and `npx vite preview --port 4173`; CHROME = Chrome path)
//
// What is measured, on the heaviest scenes, with the autopilot driving:
//  - peak draw calls / triangles / line segments per frame (all render passes):
//    deterministic, the real guard against scenery growing out of hand
//  - CPU cost of the game logic (physics 1 kHz + AI + HUD) per second of
//    driving, in ms: independent of the frame rate (CI renders in software,
//    slowly, and runs more physics steps per frame). CI machines vary, so the
//    budget is loose: 4x this machine, and never under 80 ms per second (8% of
//    a core), since a fast machine would set it too tight for CI. The render call time is
//    shown for information only.
//  - JS bundle size, gzipped
// --write rewrites the budget from this run (counts +25%, logic ×4 min 80, bundle +15%).
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const base = (process.argv[2] ?? 'http://localhost:4173/').replace(/\?.*$/, '');
const write = process.argv.includes('--write');
const BUDGET = new URL('./perf-budget.json', import.meta.url);
const SCENES = [
  { key: 'monaco', url: 'pista=monaco&auto=ferrari-f40&pilota=nauda&demo' },
  { key: 'monza', url: 'pista=monza&auto=ferrari-f40&pilota=nauda&demo' },
  { key: 'spa-race', url: 'pista=spa&auto=ferrari-f40&pilota=nauda&gara=3' },
];

const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? 0; };

const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

const measured = {};
const info = {};
for (const s of SCENES) {
  await page.goto(`${base}?nopad&${s.url}`);
  await page.waitForFunction(() => window.__lineePerf, null, { timeout: 20000 });
  await page.waitForTimeout(6000); // drive (race: countdown + start)
  const p = await page.evaluate(() => ({ ...window.__lineePerf }));
  measured[s.key] = {
    calls: p.calls, triangles: p.triangles, lines: p.lines,
    logicMsPerSec: +((p.logicMs.reduce((a, b) => a + b, 0) / Math.max(1, p.dtMs.reduce((a, b) => a + b, 0))) * 1000).toFixed(1),
  };
  info[s.key] = { renderMedianMs: +pct(p.renderMs, 0.5).toFixed(2), fps: +(1000 / Math.max(1, pct(p.dtMs, 0.5))).toFixed(0) };
}
await browser.close();

const dist = new URL('../dist/assets/', import.meta.url);
const js = readdirSync(dist).filter((f) => f.endsWith('.js'));
measured.bundle = { jsGzipKb: +(js.reduce((n, f) => n + gzipSync(readFileSync(new URL(f, dist))).length, 0) / 1024).toFixed(1) };

if (write) {
  const budget = {};
  for (const [k, m] of Object.entries(measured)) {
    budget[k] = Object.fromEntries(Object.entries(m).map(([n, v]) => [n,
      n === 'logicMsPerSec' ? Math.max(80, +(v * 4).toFixed(0)) : n === 'jsGzipKb' ? +(v * 1.15).toFixed(0) : Math.ceil(v * 1.25)]));
  }
  writeFileSync(BUDGET, JSON.stringify(budget, null, 2) + '\n');
  console.log('budget written');
}

const budget = JSON.parse(readFileSync(BUDGET, 'utf8'));
const over = [];
console.log('scene      metric            measured     budget');
for (const [k, m] of Object.entries(measured)) {
  for (const [n, v] of Object.entries(m)) {
    const b = budget[k]?.[n];
    const bad = b !== undefined && v > b;
    if (bad) over.push(`${k}.${n}: ${v} > ${b}`);
    console.log(`${k.padEnd(10)} ${n.padEnd(17)} ${String(v).padStart(10)} ${String(b ?? '—').padStart(10)}${bad ? '  OVER' : ''}`);
  }
}
for (const [k, m] of Object.entries(info)) console.log(`${k.padEnd(10)} (info) render call ${m.renderMedianMs} ms median, ${m.fps} fps`);
if (errors.length) console.log(`page errors:\n${errors.join('\n')}`);
if (over.length) console.log(`\nOVER BUDGET:\n${over.join('\n')}\n(if the growth is wanted: node tools/perf.mjs <url> --write, and commit the budget)`);
process.exit(over.length || errors.length ? 1 : 0);
