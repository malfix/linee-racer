import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { defineConfig, type Plugin, type ResolvedConfig } from 'vite';
import { carFiles } from './tools/carPlugin';
import { buildServiceWorker, precacheList, publishedHtml } from './tools/siteBuild';

/** every file under `dir`, relative to it, with "/" */
function filesUnder(dir: string): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => relative(dir, join(e.parentPath, e.name)).split(sep).join('/'))
    .sort();
}

/**
 * Production-only steps (the dev server is untouched, so hot reload keeps working):
 *  - the page gets its Content-Security-Policy, the link-preview tags and the
 *    counter script from the site itself
 *  - the service worker is written from public/sw.js with the list of the
 *    files of this build and a cache name derived from their content
 */
function publish(): Plugin {
  let config: ResolvedConfig;
  return {
    name: 'linee-racer:publish',
    apply: 'build',
    configResolved(c) { config = c; },
    transformIndexHtml: {
      order: 'post',
      handler: (html) => publishedHtml(html, config.base),
    },
    closeBundle() {
      const out = resolve(config.root, config.build.outDir);
      const files = filesUnder(out);
      const hash = createHash('sha256');
      for (const url of precacheList(files)) {
        const file = url === './' ? 'index.html' : url.slice(2);
        hash.update(file).update('\0').update(readFileSync(join(out, file))).update('\0');
      }
      const template = readFileSync(resolve(config.root, config.publicDir, 'sw.js'), 'utf8');
      writeFileSync(join(out, 'sw.js'), buildServiceWorker(template, files, hash.digest('hex').slice(0, 12)));
    },
  };
}

export default defineConfig({
  plugins: [carFiles(), publish()],
  build: {
    // the notices of what the bundle contains (three.js, MIT) travel with it
    license: { fileName: 'THIRD-PARTY-LICENSES.md' },
    rolldownOptions: {
      output: {
        // three.js in a chunk of its own: its name changes only when three is
        // upgraded, so returning players do not download it again at every deploy
        codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three[\\/]/ }] },
      },
    },
  },
});
