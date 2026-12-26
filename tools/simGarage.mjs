// A build of the game with more cars than it has, to see what the garage to
// come weighs and looks like. Never shipped: the cars are copies of the
// present ones under made-up names, each with laps a little different.
//
// Usage: node tools/simGarage.mjs [cars] [outDir]      (124, node_modules/.sim)
// Then:  LINEE_DIST=node_modules/.sim node tools/perf.mjs      (or smoke.mjs, offline.mjs)
//
// With --test the tests of the garage, the menus and the championships run on
// those cars too, instead of the build: they must hold with any number of them.
//
// The sources are copied to a temporary folder, the cars are added there the
// way a real one is (three files each), and that copy is built. Every car gets
// a line drawing, copies of the present ones where there is none, as planned.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const test = process.argv.includes('--test');
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const total = Number(args[0] ?? 124);
const out = resolve(args[1] ?? join(ROOT, 'node_modules/.sim'));
const dir = mkdtempSync(join(tmpdir(), 'linee-racer-sim-'));

/** the tests that depend on how many cars there are and in which order, not on what each one is */
const TESTS = ['bigGarage', 'cars', 'championship', 'garage', 'i18n', 'menu-data', 'menu-logic', 'menuBundle', 'raceFormats', 'raceLapSession', 'raceStorage'];

/** the same numbers at every run */
let seed = 1;
const random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
const pick = (list) => list[Math.floor(random() * list.length)];
const word = () => pick(['ar', 'bel', 'cor', 'dan', 'es', 'fir', 'gal', 'hor', 'is', 'jun', 'kar', 'lon']) + pick(['a', 'e', 'i', 'o', 'u']) + pick(['ra', 'ston', 'vel', 'ti', 'mark', 'gen', 'ro', 'lux', 'na', 'fer']);
const title = (s) => s[0].toUpperCase() + s.slice(1);

try {
  for (const f of ['src', 'public', 'tools', 'index.html', 'LICENSE.md', 'package.json', 'tsconfig.json', 'vite.config.ts', 'vitest.config.ts', 'tests']) cpSync(join(ROOT, f), join(dir, f), { recursive: true });
  symlinkSync(join(ROOT, 'node_modules'), join(dir, 'node_modules'));
  const cars = join(dir, 'src/realCars/cars'), measures = join(dir, 'src/data/carData'), lines = join(dir, 'src/data/carLines');
  const ids = readdirSync(cars).map((f) => f.slice(0, -3));
  const drawn = readdirSync(lines).map((f) => f.slice(0, -5));
  const give = (id, k) => {
    const file = join(lines, `${id}.json`);
    if (existsSync(file)) return;
    writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(join(lines, `${drawn[k % drawn.length]}.json`), 'utf8')), id }));
  };
  ids.forEach(give);
  for (let n = 0; ids.length + n < total; n++) {
    const from = ids[(n * 7) % ids.length], maker = word(), model = word(), num = 100 + Math.floor(random() * 900);
    const id = `${maker}-${model}-${num}`;
    // JSON.stringify quotes the way both files do or accept
    writeFileSync(join(cars, `${id}.ts`), readFileSync(join(cars, `${from}.ts`), 'utf8')
      .replace(/\bid: '[^']+'/, `id: '${id}'`)
      .replace(/\bname: (?:'[^']+'|"[^"]+")/, `name: '${title(maker)} ${title(model)} ${num}'`));
    const data = JSON.parse(readFileSync(join(measures, `${from}.json`), 'utf8')), pace = 0.93 + 0.14 * random();
    for (const l of Object.values(data.laps)) if (l.lap) l.lap = +(l.lap * pace * (0.99 + 0.02 * random())).toFixed(2);
    writeFileSync(join(measures, `${id}.json`), JSON.stringify(data));
    give(id, n);
  }
  if (test) {
    execFileSync(process.execPath, [join(ROOT, 'node_modules/vitest/vitest.mjs'), 'run', ...TESTS.map((t) => `tests/${t}.test.ts`)], { cwd: dir, stdio: 'inherit' });
  } else {
    rmSync(out, { recursive: true, force: true });
    execFileSync(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', out, '--emptyOutDir', '--logLevel', 'warn'], { cwd: dir, stdio: 'inherit' });
    console.log(`${readdirSync(cars).length} cars in ${out}`);
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
