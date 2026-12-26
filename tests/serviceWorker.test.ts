import { beforeEach, describe, expect, it } from 'vitest';
import swSource from '../public/sw.js?raw';
import { buildServiceWorker } from '../tools/siteBuild';

/**
 * The real worker (public/sw.js as the build writes it) run against a small
 * stand-in for the browser: a cache storage, a server and the three events.
 */
const SCOPE = 'https://example.test/linee-racer/';
const ID = 'build1';

interface FakeRequest { url: string; method: string; mode: string; cache?: string | undefined }
interface FakeEvent { request: FakeRequest; waitUntil(p: Promise<unknown>): void; respondWith(p: Promise<Response>): void }
type Handler = (e: FakeEvent) => void;
type Server = Map<string, { status: number; body: string }>;

class FakeCache {
  readonly map = new Map<string, Response>();
  constructor(private readonly net: (r: FakeRequest) => Promise<Response>) {}
  async addAll(reqs: FakeRequest[]): Promise<void> {
    const got = await Promise.all(reqs.map(async (r) => [r.url, await this.net(r)] as const));
    if (got.some(([, res]) => !res.ok)) throw new TypeError('addAll: a request failed');
    for (const [url, res] of got) this.map.set(url, res);
  }
  async match(key: FakeRequest | string): Promise<Response | undefined> {
    const url = typeof key === 'string' ? new URL(key, `${SCOPE}sw.js`).href : key.url;
    return this.map.get(url)?.clone();
  }
  async put(key: FakeRequest, res: Response): Promise<void> { this.map.set(key.url, res); }
}

function boot(source: string, server: Server, state: { online: boolean }, stores: Map<string, FakeCache>) {
  const handlers = new Map<string, Handler>();
  const asked: FakeRequest[] = [];
  const net = async (req: FakeRequest, init?: { cache?: string }): Promise<Response> => {
    if (!state.online) throw new TypeError('Failed to fetch');
    const r = init?.cache ? { ...req, cache: init.cache } : req;
    asked.push(r);
    const hit = server.get(r.url.replace(/\?.*$/, ''));
    return new Response(hit?.body ?? 'not found', { status: hit?.status ?? 404 });
  };
  const caches = {
    async open(name: string) {
      let c = stores.get(name);
      if (!c) { c = new FakeCache(net); stores.set(name, c); }
      return c;
    },
    async keys() { return [...stores.keys()]; },
    async delete(name: string) { return stores.delete(name); },
  };
  const self = {
    addEventListener: (type: string, h: Handler) => { handlers.set(type, h); },
    skipWaiting: async () => undefined,
    clients: { claim: async () => undefined },
    registration: { scope: SCOPE },
    location: new URL(`${SCOPE}sw.js`),
  };
  class Req implements FakeRequest {
    url: string; method = 'GET'; mode = 'cors'; cache: string | undefined;
    constructor(u: string, init?: { cache?: string }) { this.url = new URL(u, self.location.href).href; this.cache = init?.cache; }
  }
  new Function('self', 'caches', 'fetch', 'Request', source)(self, caches, net, Req);

  const handler = (type: string): Handler => {
    const h = handlers.get(type);
    if (!h) throw new Error(`the worker has no ${type} handler`);
    return h;
  };
  const lifecycle = async (type: 'install' | 'activate'): Promise<void> => {
    let done: Promise<unknown> = Promise.resolve();
    handler(type)({ request: { url: '', method: 'GET', mode: '' }, waitUntil: (p) => { done = p; }, respondWith: () => undefined });
    await done;
  };
  /** the answer of the worker, or null when it leaves the request to the browser */
  const request = async (path: string, mode = 'cors', method = 'GET'): Promise<Response | null> => {
    const answers: Promise<Response>[] = [];
    const url = /^https?:/.test(path) ? path : SCOPE + path;
    handler('fetch')({ request: { url, method, mode }, waitUntil: () => undefined, respondWith: (p) => { answers.push(p); } });
    const res = (await answers.at(0)) ?? null;
    await new Promise((r) => setTimeout(r, 0)); // let a run-time store finish
    return res;
  };
  const text = async (path: string, mode = 'cors'): Promise<string | null> => (await request(path, mode))?.text() ?? null;
  return { lifecycle, request, text, asked };
}

describe('service worker', () => {
  const FILES = ['index.html', 'assets/index-a1.js', 'assets/index-a1.css', 'assets/race-b2.js', 'assets/engineWorklet-c3.js', 'manifest.webmanifest', 'icon.svg'];
  let server: Server;
  let state: { online: boolean };
  let stores: Map<string, FakeCache>;
  let sw: ReturnType<typeof boot>;

  beforeEach(async () => {
    server = new Map([[SCOPE, { status: 200, body: 'PAGE v1' }]]);
    for (const f of FILES.slice(1)) server.set(SCOPE + f, { status: 200, body: `${f} v1` });
    state = { online: true };
    stores = new Map();
    sw = boot(buildServiceWorker(swSource, FILES, ID), server, state, stores);
    await sw.lifecycle('install');
    await sw.lifecycle('activate');
  });

  it('after one visit the whole game is stored: page, bundle, styles, race chunk, engine worklet', async () => {
    state.online = false;
    expect(await sw.text('', 'navigate')).toBe('PAGE v1');
    expect(await sw.text('?pista=monza&auto=ferrari-f40', 'navigate')).toBe('PAGE v1');
    for (const f of FILES.slice(1)) expect(await sw.text(f)).toBe(`${f} v1`);
  });

  it('asks the server, not the HTTP cache, for the files whose name does not change', () => {
    const mode = (f: string) => sw.asked.find((r) => r.url === SCOPE + f)?.cache;
    expect(mode('')).toBe('reload');
    expect(mode('manifest.webmanifest')).toBe('reload');
    expect(mode('assets/index-a1.js')).toBe('default');
  });

  it('a page is checked with the server even when the HTTP cache still holds it', async () => {
    // GitHub Pages lets the browser keep index.html for ten minutes: after a deploy the old page
    // would come back from there, asking for scripts the new build no longer has
    await sw.request('?pista=monza', 'navigate');
    expect(sw.asked.at(-1)?.url).toBe(`${SCOPE}?pista=monza`);
    expect(sw.asked.at(-1)?.cache).toBe('no-cache');
  });

  it('installs all or nothing: a missing file fails the install and the old cache stays whole', async () => {
    const broken = boot(buildServiceWorker(swSource, [...FILES, 'assets/gone-z9.js'], 'build2'), server, state, stores);
    await expect(broken.lifecycle('install')).rejects.toThrow();
    expect(stores.get('linee-racer-build2')?.map.size ?? 0).toBe(0);
    expect(stores.get(`linee-racer-${ID}`)?.map.size).toBe(FILES.length);
  });

  it('a deploy downloads only what it changed: the hashed files already stored are copied', async () => {
    const files = [...FILES.filter((f) => !f.includes('race-')), 'assets/race-n3.js'];
    server.set(`${SCOPE}assets/race-n3.js`, { status: 200, body: 'race v2' });
    const next = boot(buildServiceWorker(swSource, files, 'build2'), server, state, stores);
    await next.lifecycle('install');
    expect(next.asked.map((r) => r.url.slice(SCOPE.length)).sort()).toEqual(['', 'assets/race-n3.js', 'icon.svg', 'manifest.webmanifest']);
    await next.lifecycle('activate');
    expect([...stores.keys()]).toEqual(['linee-racer-build2']);
    state.online = false;
    expect(await next.text('assets/index-a1.js')).toBe('assets/index-a1.js v1');
    expect(await next.text('assets/race-n3.js')).toBe('race v2');
  });

  it('a missing page visited online does not replace the offline start page', async () => {
    expect((await sw.request('docs/AUTO.md', 'navigate'))?.status).toBe(404); // online the real answer is shown
    state.online = false;
    expect(await sw.text('', 'navigate')).toBe('PAGE v1');
  });

  it('a server error on the page falls back to the stored page', async () => {
    server.set(SCOPE, { status: 503, body: 'unavailable' });
    expect(await sw.text('', 'navigate')).toBe('PAGE v1');
  });

  it('online, the page always comes from the server, so a deploy shows up at once', async () => {
    server.set(SCOPE, { status: 200, body: 'PAGE v2' });
    expect(await sw.text('', 'navigate')).toBe('PAGE v2');
    state.online = false; // and the new page was not stored next to the old bundle
    expect(await sw.text('', 'navigate')).toBe('PAGE v1');
  });

  it('a new build deletes the cache of the old one, and only caches of this game', async () => {
    stores.set('another-site-v1', new FakeCache(async () => new Response('x')));
    server.set(`${SCOPE}manifest.webmanifest`, { status: 200, body: 'manifest v2' });
    const next = boot(buildServiceWorker(swSource, FILES, 'build2'), server, state, stores);
    await next.lifecycle('install');
    expect([...stores.keys()].sort()).toEqual(['another-site-v1', 'linee-racer-build1', 'linee-racer-build2']);
    await next.lifecycle('activate');
    expect([...stores.keys()].sort()).toEqual(['another-site-v1', 'linee-racer-build2']);
    // files with a fixed name are fresh in the new build
    expect(await next.text('manifest.webmanifest')).toBe('manifest v2');
  });

  it('stores at run time only hashed files under assets/', async () => {
    server.set(`${SCOPE}assets/late-d4.js`, { status: 200, body: 'late' });
    server.set(`${SCOPE}docs/note.txt`, { status: 200, body: 'note' });
    await sw.request('assets/late-d4.js');
    await sw.request('docs/note.txt');
    await sw.request('assets/missing-e5.js'); // 404: not stored
    const keys = [...(stores.get(`linee-racer-${ID}`)?.map.keys() ?? [])];
    expect(keys).toContain(`${SCOPE}assets/late-d4.js`);
    expect(keys).not.toContain(`${SCOPE}docs/note.txt`);
    expect(keys).not.toContain(`${SCOPE}assets/missing-e5.js`);
  });

  it('leaves alone other sites, other paths of the origin and requests that are not GET', async () => {
    expect(await sw.request('https://lineeracer.goatcounter.com/count?p=/')).toBeNull();
    expect(await sw.request('https://example.test/another-project/app.js')).toBeNull();
    expect(await sw.request('assets/index-a1.js', 'cors', 'POST')).toBeNull();
  });
});
