// How much of each car's outline is missing: the breaks that make a roof or a
// sill look dashed. Each car is drawn as the race draws it and looked at from
// the side, from behind, three-quarter and from the chase camera, near and far
// (tools/carGapsPage.ts says from where), and every pixel of the edge of what
// it covers is checked for a line on it.
//
// Usage: node tools/carGaps.mjs [car,car...] [--lines <folder>] [--shots <folder>] [--json <file>]
//   --lines: the drawings to measure, instead of src/data/carLines (a copy made before a change)
//   --shots: also a picture of each car from each place, as the race shows it, and (-1) as it is measured
//   One line per car, worst first: from each place the share of the outline
//   without a line (%, but for the edges that face the ground) and, after the stroke, the same for the edges that face the sky.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { hermetic, launch } from './browser.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const option = (name) => { const i = args.indexOf(name); return i < 0 ? null : resolve(args.splice(i, 2)[1]); };
const lines = option('--lines') ?? join(ROOT, 'src/data/carLines'), shots = option('--shots'), json = option('--json');

const server = await createServer({ root: ROOT, logLevel: 'error', server: { host: '127.0.0.1', port: 5300, hmr: false } });
await server.listen();
const base = `http://127.0.0.1:${server.httpServer.address().port}/`;
const browser = await launch();
try {
  const context = await browser.newContext();
  await hermetic(context);
  const page = await context.newPage();
  page.on('pageerror', (e) => console.error(e.message));
  await page.route(`${base}gaps`, (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><script type="module" src="/tools/carGapsPage.ts"></script>' }));
  await page.goto(`${base}gaps`);
  await page.waitForFunction(() => window.gapsPage, null, { timeout: 60000 });
  const { ids, places } = await page.evaluate(() => ({ ids: window.gapsPage.ids, places: window.gapsPage.places }));
  const all = {};
  if (shots) mkdirSync(shots, { recursive: true });
  for (const id of args[0] ? args[0].split(',') : ids) {
    const text = readFileSync(join(lines, `${id}.json`), 'utf8');
    all[id] = await page.evaluate(([car, drawing]) => window.gapsPage.gaps(car, drawing), [id, text]);
    if (shots) for (const place of places) {
      for (const [dashes, tail] of [[false, ''], [true, '-1']]) {
        const url = await page.evaluate((a) => window.gapsPage.picture(...a), [id, text, place, dashes]);
        writeFileSync(join(shots, `${id}-${place.replace(' ', '-')}${tail}.png`), Buffer.from(url.split(',')[1], 'base64'));
      }
    }
  }
  if (json) writeFileSync(json, JSON.stringify(all));
  const pct = (v) => (v * 100).toFixed(1);
  const worst = (r) => Math.max(...Object.values(r).map((g) => g.dark));
  process.stdout.write(`${'car'.padEnd(28)}${places.map((p) => p.padStart(12)).join('')}\n`);
  for (const [id, r] of Object.entries(all).sort((a, b) => worst(b[1]) - worst(a[1]))) {
    process.stdout.write(`${id.padEnd(28)}${places.map((p) => `${pct(r[p].dark)}/${pct(r[p].top)}`.padStart(12)).join('')}\n`);
  }
} finally {
  await browser.close();
  await server.close();
}
