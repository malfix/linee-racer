import { describe, expect, it } from 'vitest';
import swTemplate from '../public/sw.js?raw';
import indexHtml from '../index.html?raw';
import { buildServiceWorker, contentSecurityPolicy, precacheList, publishedHtml, socialTags, SITE_URL } from '../tools/siteBuild';

describe('precache list of the service worker', () => {
  const files = [
    'index.html', 'sw.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'count.js',
    'assets/index-abc.js', 'assets/index-abc.css', 'assets/race-def.js', 'assets/engineWorklet-123.js',
    'assets/index-abc.js.map', 'social.png', 'screenshot-wide.png', 'apple-touch-icon.png', 'icon-maskable-512.png',
    'THIRD-PARTY-LICENSES.md', '.vite/manifest.json',
  ];
  const list = precacheList(files);

  it('holds the page, the bundle, the styles and the lazy chunks: one visit is enough to play offline', () => {
    for (const u of ['./', './assets/index-abc.js', './assets/index-abc.css', './assets/race-def.js', './assets/engineWorklet-123.js', './manifest.webmanifest', './count.js']) {
      expect(list).toContain(u);
    }
  });
  it('leaves out the worker itself, maps, notices and the images only other sites ask for', () => {
    for (const u of list) expect(u).not.toMatch(/sw\.js|\.map|\.md|social|screenshot|apple-touch|maskable|\.vite/);
    expect(list).not.toContain('./index.html');
  });
  it('does not depend on the order the files were listed in', () => {
    expect(precacheList([...files].reverse())).toEqual(list);
  });
});

describe('service worker of a build', () => {
  it('gets its own cache name and file list', () => {
    const sw = buildServiceWorker(swTemplate, ['index.html', 'assets/a-1.js'], 'abc123');
    expect(sw).toContain("const CACHE = 'linee-racer-abc123';");
    expect(sw).toContain('const PRECACHE = ["./","./assets/a-1.js"];');
    expect(sw).not.toContain('linee-racer-dev');
  });
  it('two builds with different content never share a cache', () => {
    expect(buildServiceWorker(swTemplate, [], 'aaa')).not.toEqual(buildServiceWorker(swTemplate, [], 'bbb'));
  });
  it('refuses a template without the two lines, and an id that is not a plain token', () => {
    expect(() => buildServiceWorker('self.addEventListener("fetch", () => {});', [], 'abc')).toThrow(/CACHE or PRECACHE/);
    expect(() => buildServiceWorker(swTemplate, [], "x'; evil()")).toThrow(/plain token/);
  });
});

describe('published page', () => {
  const html = publishedHtml(indexHtml, '/linee-racer/');

  it('carries a policy that lets scripts come from the site only', () => {
    const csp = contentSecurityPolicy();
    expect(csp).toContain("script-src 'self';");
    expect(csp).not.toContain('unsafe-eval');
    expect(csp).not.toMatch(/script-src[^;]*unsafe-inline/);
    expect(html).toContain(`<meta http-equiv="Content-Security-Policy" content="${csp}" />`);
  });
  it('loads nothing from another site: the counter script is the copy in public/', () => {
    expect(html).not.toMatch(/src="https?:/);
    expect(html).toContain('src="/linee-racer/count.js"');
    // the hits still go to the counter, and the policy allows exactly that host
    expect(html).toContain('data-goatcounter="https://lineeracer.goatcounter.com/count"');
    expect(contentSecurityPolicy()).toContain("connect-src 'self' https://lineeracer.goatcounter.com");
  });
  it('has no inline script and no inline event handler, which the policy would block', () => {
    expect(indexHtml).not.toMatch(/<script(?![^>]*\bsrc=)[^>]*>/);
    expect(indexHtml).not.toMatch(/\son[a-z]+="/);
  });
  it('gives a shared link a preview with absolute addresses', () => {
    const tags = socialTags();
    expect(tags.join('\n')).toContain(`<meta property="og:image" content="${SITE_URL}social.png" />`);
    expect(tags.join('\n')).toContain('<meta name="twitter:card" content="summary_large_image" />');
    expect(tags.join('\n')).toContain(`<link rel="canonical" href="${SITE_URL}" />`);
    for (const tag of tags) expect(html).toContain(tag);
  });
  it('refuses a page that loads a script from elsewhere', () => {
    expect(() => publishedHtml(indexHtml.replace('</body>', '<script src="https://example.com/x.js"></script></body>'))).toThrow(/another site/);
  });
});
