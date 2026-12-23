/**
 * Pure helpers of the production build (used by vite.config.ts, tested in
 * tests/siteBuild.test.ts). Nothing here touches the file system, so the
 * game's own TypeScript project can check it without the Node types.
 */

/** Where the game is published: the only place to change for a custom domain. */
export const SITE_URL = 'https://malfix.github.io/linee-racer/';

/** Where the visit counter sends its hits (src/analytics.ts, index.html). */
export const COUNTER_ORIGIN = 'https://lineeracer.goatcounter.com';

const SITE_TITLE = 'Linee Racer';
const SITE_DESCRIPTION = 'Driving game in the browser: white vector lines on black, realistic physics, real cars and circuits.';

/**
 * Files of the build the service worker does not store: itself, source maps,
 * notices, and the images only other sites or the install dialog ask for.
 */
const NOT_PRECACHED = [
  /^sw\.js$/, /\.map$/, /\.md$/, /(^|\/)\./,
  /^social\.png$/, /^screenshot-.*\.png$/, /^apple-touch-icon\.png$/, /^icon-maskable-.*\.png$/,
];

/**
 * The URLs the service worker stores at install, relative to its own
 * location: every file of the build (paths relative to the output folder,
 * with "/"), the page itself as "./".
 */
export function precacheList(files: readonly string[]): string[] {
  const out = files
    .filter((f) => !NOT_PRECACHED.some((re) => re.test(f)))
    .map((f) => (f === 'index.html' ? './' : `./${f}`));
  return [...new Set(out)].sort();
}

/**
 * The service worker of one build: the template (public/sw.js) with its cache
 * name and its file list replaced. Throws when the template lost one of the
 * two lines, so a broken worker never ships silently.
 */
export function buildServiceWorker(template: string, files: readonly string[], buildId: string): string {
  const cacheLine = /^const CACHE = '[^']*';$/m;
  const listLine = /^const PRECACHE = \[[^\]]*\];$/m;
  if (!cacheLine.test(template) || !listLine.test(template)) {
    throw new Error('public/sw.js: the CACHE or PRECACHE line was not found');
  }
  if (!/^[a-z0-9]+$/.test(buildId)) throw new Error(`build id "${buildId}" is not a plain token`);
  return template
    .replace(cacheLine, () => `const CACHE = 'linee-racer-${buildId}';`)
    .replace(listLine, () => `const PRECACHE = ${JSON.stringify(precacheList(files))};`);
}

/**
 * Content-Security-Policy of the published page. Scripts come from the site
 * only (the counter script is served from public/), so a text that reaches
 * the page as HTML can not run code. Inline styles stay allowed: the page
 * has a <style> block and the menus set style attributes.
 */
export function contentSecurityPolicy(counterOrigin: string = COUNTER_ORIGIN): string {
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${counterOrigin}`,
    `connect-src 'self' ${counterOrigin}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
  ].join('; ');
}

const attr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** The tags that give a shared link its preview (Open Graph, Twitter) and the canonical address. */
export function socialTags(siteUrl: string = SITE_URL): string[] {
  const image = new URL('social.png', siteUrl).href;
  const meta = (key: 'property' | 'name', name: string, content: string) => `<meta ${key}="${name}" content="${attr(content)}" />`;
  return [
    `<link rel="canonical" href="${attr(siteUrl)}" />`,
    meta('property', 'og:type', 'website'),
    meta('property', 'og:site_name', SITE_TITLE),
    meta('property', 'og:title', SITE_TITLE),
    meta('property', 'og:description', SITE_DESCRIPTION),
    meta('property', 'og:url', siteUrl),
    meta('property', 'og:image', image),
    meta('property', 'og:image:width', '1200'),
    meta('property', 'og:image:height', '630'),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:title', SITE_TITLE),
    meta('name', 'twitter:description', SITE_DESCRIPTION),
    meta('name', 'twitter:image', image),
  ];
}

/**
 * The counter script as index.html names it: the copy in public/. Vite puts
 * the base path in front of it before this step; a page that has not been
 * through Vite (the tests) gets it here.
 */
const OWN_COUNTER = 'src="/count.js"';

/**
 * The published page: index.html with the policy and the preview tags added
 * to its head, and the counter script (public/count.js) under the base path. `base` is the path the site is served from.
 * Throws when a mark it relies on is gone or something else comes from another site.
 */
export function publishedHtml(html: string, base: string = '/', siteUrl: string = SITE_URL): string {
  const charset = /<meta charset="UTF-8" \/>/i;
  if (!charset.test(html)) throw new Error('index.html: <meta charset="UTF-8" /> not found');
  const own = html.replace(OWN_COUNTER, () => `src="${attr(base)}count.js"`);
  if (/<(script|img|link)\b[^>]*\s(src|href)="(https?:)?\/\//.test(own)) {
    throw new Error('index.html: a script, style or image is loaded from another site');
  }
  const head = [
    `<meta http-equiv="Content-Security-Policy" content="${attr(contentSecurityPolicy())}" />`,
    ...socialTags(siteUrl),
  ];
  return own.replace(charset, (m) => `${m}\n    ${head.join('\n    ')}`);
}
