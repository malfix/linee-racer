// Shared by the browser checks (smoke.mjs, perf.mjs, offline.mjs): a browser,
// a server for the built game, and a hermetic page.
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/** the build that is checked: dist/, or the folder named by LINEE_DIST (tools/simGarage.mjs makes one with more cars) */
export const DIST = process.env.LINEE_DIST ? resolve(process.env.LINEE_DIST) + sep : fileURLToPath(new URL('../dist/', import.meta.url));

/** software rendering: the same picture on a laptop and on a CI machine without a GPU */
const SOFTWARE_GL = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'];

/**
 * Headless Chrome: the executable named by CHROME, or the Chrome installed
 * on this machine (Playwright's own browsers are not downloaded).
 */
export async function launch(args = SOFTWARE_GL) {
  const where = process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' };
  try {
    return await chromium.launch({ ...where, args });
  } catch (e) {
    throw new Error(`Chrome did not start (${String(e.message).split('\n')[0]}).\nInstall Google Chrome, or set CHROME to a Chrome/Chromium executable.`);
  }
}

/** the path the build in `dir` is meant to be served from ("/" or "/linee-racer/"), read from its page */
export function builtBase(dir = DIST) {
  const page = resolve(dir, 'index.html');
  if (!existsSync(page)) throw new Error(`no build in ${dir}: run "npx vite build" first`);
  const m = readFileSync(page, 'utf8').match(/<script type="module"[^>]* src="([^"]*\/)assets\//);
  if (!m) throw new Error(`${page}: entry script not found`);
  return m[1];
}

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.md': 'text/markdown; charset=utf-8',
};

/**
 * A static server that behaves like GitHub Pages: the build is under its
 * base path, a missing file is a real 404 (no fallback to the page) and
 * every answer may be kept by the HTTP cache for ten minutes.
 * Resolves to { url, hits, close }: `hits` lists the paths asked for.
 */
export async function serve(dir = DIST, base = builtBase(dir)) {
  const root = resolve(dir);
  const hits = [];
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    hits.push(url.pathname);
    const notFound = () => res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }).end('<!doctype html><title>404</title><h1 id="not-found">404 File not found</h1>');
    if (!url.pathname.startsWith(base)) { notFound(); return; }
    let file = resolve(root, decodeURIComponent(url.pathname.slice(base.length)));
    if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
    if (existsSync(file) && statSync(file).isDirectory()) {
      if (!url.pathname.endsWith('/')) { res.writeHead(301, { Location: `${url.pathname}/${url.search}` }).end(); return; }
      file = resolve(file, 'index.html');
    }
    if (!existsSync(file)) { notFound(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'max-age=600' }).end(readFileSync(file));
  });
  await new Promise((done, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', done); });
  const { port } = server.address();
  return {
    url: `http://localhost:${port}${base}`,
    hits,
    close: () => new Promise((done) => { server.closeAllConnections(); server.close(done); }),
  };
}

/**
 * Where to find the game: the URL given on the command line (a server that
 * is already running: it is waited for, up to half a minute), or the build
 * in dist/ served from here. Resolves to { url, close }; `url` ends with "/".
 */
export async function gameServer(given) {
  if (!given) return serve();
  const url = given.replace(/[?#].*$/, '');
  for (let i = 0; ; i++) {
    try { if ((await fetch(url)).ok) break; } catch { /* not up yet */ }
    if (i >= 60) throw new Error(`no answer from ${url}`);
    await new Promise((r) => setTimeout(r, 500));
  }
  return { url, close: async () => undefined };
}

/**
 * Nothing leaves the machine: requests to other hosts are refused before
 * they are made (the visit counter would otherwise tie the checks to a
 * third party being reachable), and the texts are Italian whatever the
 * language of the machine.
 */
export async function hermetic(context, lang = 'it') {
  await context.route((u) => !['localhost', '127.0.0.1'].includes(u.hostname), (route) => route.abort());
  await context.addInitScript((l) => { try { localStorage.setItem('linee-racer:lingua', l); } catch { /* no storage */ } }, lang);
}
