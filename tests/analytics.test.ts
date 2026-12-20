import { afterEach, describe, expect, it, vi } from 'vitest';
import { trackEvent, trackLabel, trackPage } from '../src/analytics';

type Hit = { path: string; title?: string; event?: boolean };
const g = globalThis as { window?: unknown; goatcounter?: unknown };

describe('analytics (GoatCounter)', () => {
  afterEach(() => {
    delete g.window;
    delete g.goatcounter;
    vi.useRealTimers();
  });

  it('tracks drawn by the player are counted as "personale", never by key', () => {
    expect(trackLabel({ key: 'monza' })).toBe('monza');
    expect(trackLabel({ key: 'la-mia-pista-di-casa', custom: true })).toBe('personale');
  });

  it('hits sent before count.js has loaded are queued, then delivered in order', () => {
    vi.useFakeTimers();
    g.window = globalThis;
    const hits: Hit[] = [];
    trackPage('/prova/spa', 'Prova libera · Spa');
    trackEvent('/giro-spa', 'Primo giro valido');
    expect(hits).toEqual([]);
    g.goatcounter = { count: (h: Hit) => hits.push(h) }; // count.js arrives
    vi.advanceTimersByTime(250);
    expect(hits).toEqual([
      { path: '/prova/spa', title: 'Prova libera · Spa' },
      { path: 'giro-spa', title: 'Primo giro valido', event: true },
    ]);
  });

  it('a failing or missing counter never throws into the game', () => {
    g.window = globalThis;
    g.goatcounter = { count: () => { throw new Error('blocked'); } };
    expect(() => trackPage('/', 'Menu')).not.toThrow();
    delete g.window;
    expect(() => trackEvent('editor', 'Editor')).not.toThrow(); // no window (tests, SSR)
  });
});
