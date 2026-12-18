// Builds tools/car-viewer/cars.json: driver measurements in parallel shards
// (one vitest process per core), then the final export that merges them.
//   node tools/carViewer.mjs        (npm run cars:viewer)
// On macOS run it under `caffeinate -i`: background processes are throttled when the machine idles.
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import { existsSync, rmSync } from 'node:fs';

const SHARDS = 'tools/car-viewer/.drivers';
const n = Math.max(1, cpus().length - 1);
const run = (env) => new Promise((resolve) => {
  const p = spawn('npx', ['vitest', 'run', 'tools/carViewer.gen.test.ts'], { env: { ...process.env, ...env }, stdio: 'ignore' });
  p.on('exit', (code) => resolve(code));
});
/** a shard succeeded if it wrote its file (vitest may exit non-zero on reporter hiccups) */
const shard = async (k) => {
  for (let attempt = 0; attempt < 2; attempt++) {
    await run({ DRIVER_SHARD: `${k}/${n}` });
    if (existsSync(`${SHARDS}/${k}.json`)) return;
  }
  throw new Error(`driver shard ${k}/${n} failed twice`);
};

rmSync(SHARDS, { recursive: true, force: true });
const t0 = Date.now();
console.log(`driver measurements: ${n} shards…`);
await Promise.all(Array.from({ length: n }, (_, k) => shard(k)));
console.log(`shards done in ${((Date.now() - t0) / 1000).toFixed(0)} s, exporting…`);
const code = await run({ GEN_VIEWER: '1' });
rmSync(SHARDS, { recursive: true, force: true });
if (code !== 0 || !existsSync('tools/car-viewer/cars.json')) throw new Error('export failed');
console.log('tools/car-viewer/cars.json written');
