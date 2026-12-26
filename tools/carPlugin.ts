import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { runnerImport, type Plugin } from 'vite';

/**
 * The cars, from src/realCars and src/data to what the game downloads: the
 * module `virtual:cars` (the index, in the start-up code) and the JSON files
 * of src/carFiles.ts. Nothing is generated into the repository, so adding a
 * car is adding its files, and two branches that add cars do not collide.
 *
 * The same plugin serves the build, the dev server and the tests.
 */
const PACK = fileURLToPath(new URL('../src/realCars/pack.ts', import.meta.url));
const ID = 'virtual:cars';
const RESOLVED = '\0virtual:cars';
/** a change under these folders changes the cars */
const WATCHED = /\/src\/(realCars|data\/carData|data\/carLines)\//;

type Pack = ReturnType<typeof import('../src/realCars/pack').packCars>;
interface Output { module: string; files: Map<string, string> }

/** six letters of the content's hash: they only have to differ between two versions of the same file */
const hashOf = (text: string): string => createHash('sha256').update(text).digest('base64url').replace(/[-_]/g, '').slice(0, 6);

/** the module and the files ("car-<id>-<hash>.json" → text) of a pack */
export function carOutput(pack: Pack): Output {
  const files = new Map<string, string>();
  const put = (name: string, data: unknown): string => {
    const text = JSON.stringify(data), hash = hashOf(text);
    files.set(`${name}-${hash}.json`, text);
    return hash;
  };
  const hashes = new Map(pack.files.map((f) => [f.id, put(`car-${f.id}`, f.data)]));
  const consts = {
    ROWS: pack.rows.map((r) => [...r, hashes.get(r[0])]),
    LONGEST: pack.longest, UNCLEAN: pack.unclean,
    LAPS: put('laps', pack.laps), CREDITS: put('credits', pack.credits),
  };
  return { module: Object.entries(consts).map(([k, v]) => `export const ${k} = ${JSON.stringify(v)};`).join('\n'), files };
}

export function carFiles(): Plugin {
  let output: Promise<Output> | null = null;
  const made = (): Promise<Output> => (output ??= runnerImport<typeof import('../src/realCars/pack')>(PACK, { configFile: false, logLevel: 'error' })
    .then(({ module }) => carOutput(module.packCars())));
  return {
    name: 'linee-racer:cars',
    resolveId: (id) => (id === ID ? RESOLVED : undefined),
    load: async (id) => (id === RESOLVED ? (await made()).module : undefined),
    async generateBundle() {
      for (const [name, source] of (await made()).files) this.emitFile({ type: 'asset', fileName: `assets/${name}`, source });
    },
    configureServer(server) {
      server.watcher.on('all', (_event, file) => {
        if (!WATCHED.test(file.replaceAll('\\', '/'))) return;
        output = null;
        const mod = server.moduleGraph.getModuleById(RESOLVED);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: 'full-reload' });
      });
      server.middlewares.use((req, res, next) => {
        const name = /\/assets\/((?:car|laps|credits)-[^/?]+\.json)(?:\?|$)/.exec(req.url ?? '')?.[1];
        if (!name) { next(); return; }
        made().then(({ files }) => {
          const text = files.get(name);
          if (text === undefined) { next(); return; }
          res.setHeader('Content-Type', 'application/json');
          res.end(text);
        }, next);
      });
    },
  };
}
