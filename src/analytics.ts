/**
 * Visit counting with GoatCounter (lineeracer.goatcounter.com): no cookies,
 * no personal data. count.js (the copy in public/, served by the site itself) is loaded by index.html with "no_onload", so
 * every hit goes through here with a tidy path: the query string (car,
 * driver, debug flags…) never reaches the stats, and tracks drawn by the
 * player are counted as "personale", never by name.
 *
 * count.js skips localhost by itself: dev, smoke tests and CI are not counted.
 */

interface GoatCounter {
  count(o: { path: string; title?: string; event?: boolean }): void;
}

const pending: Parameters<GoatCounter['count']>[0][] = [];
let polling = false;

function gc(): GoatCounter | null {
  const g = (globalThis as { goatcounter?: Partial<GoatCounter> }).goatcounter;
  return g && typeof g.count === 'function' ? (g as GoatCounter) : null;
}

function send(hit: Parameters<GoatCounter['count']>[0]): void {
  if (typeof window === 'undefined') return;
  const g = gc();
  if (g) { try { g.count(hit); } catch { /* blocked or offline: never break the game */ } return; }
  // count.js loads async (or is blocked): queue, retry for half a minute
  pending.push(hit);
  if (polling) return;
  polling = true;
  let tries = 0;
  const t = window.setInterval(() => {
    const ready = gc();
    if (!ready && ++tries < 150) return;
    window.clearInterval(t);
    polling = false;
    for (const h of pending.splice(0)) { try { ready?.count(h); } catch { /* ignore */ } }
  }, 200);
}

/** a page view (paths start with "/") */
export function trackPage(path: string, title: string): void {
  send({ path, title });
}

/** an event: a name without "/", lowercase words joined by "-" */
export function trackEvent(name: string, title: string): void {
  send({ path: name.replace(/^\/+/, ''), title, event: true });
}

/** the key a track is counted under: built-in key, or "personale" */
export function trackLabel(entry: { key: string; custom?: boolean }): string {
  return entry.custom ? 'personale' : entry.key;
}
