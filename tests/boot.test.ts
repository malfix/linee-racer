import { describe, expect, it } from 'vitest';
import { describeFailure, failureKind, loadingLine, MISSING_TRACK, shouldReloadOnce } from '../src/boot';
import { translateText } from '../src/i18n';

describe('start-up failure texts', () => {
  it('recognises a browser without WebGL', () => {
    const f = describeFailure(new Error('THREE.WebGLRenderer: Error creating WebGL context.'), 'race');
    expect(f.kind).toBe('webgl');
    expect(f.title).toBe('IMPOSSIBILE AVVIARE LA GARA');
    expect(f.reason).toContain('WebGL 2');
    expect(f.detail).toBe(''); // the reason already says it
  });
  it('recognises a chunk that could not be downloaded, in the wording of each browser', () => {
    for (const m of [
      'Failed to fetch dynamically imported module: https://example.test/assets/race-abc.js',
      'error loading dynamically imported module: https://example.test/assets/race-abc.js',
      'Importing a module script failed.',
      'Unable to preload CSS for /assets/menu-abc.css',
    ]) expect(failureKind(new TypeError(m))).toBe('download');
  });
  it('keeps the message of any other error, shortened, for a bug report', () => {
    const f = describeFailure(new Error(`Unexpected token in JSON ${'x'.repeat(500)}`), 'menu');
    expect(f.kind).toBe('other');
    expect(f.title).toBe('IMPOSSIBILE AVVIARE IL GIOCO');
    expect(f.detail.startsWith('Unexpected token in JSON')).toBe(true);
    expect(f.detail.length).toBe(200);
  });
  it('survives values that are not errors', () => {
    for (const v of [undefined, null, 42, {}, 'boom']) expect(describeFailure(v, 'menu').reason.length).toBeGreaterThan(0);
    expect(describeFailure('boom', 'menu').detail).toBe('boom');
  });
  const goneTrack = (): Error => Object.assign(new Error('pista personale non trovata: forse è stata eliminata'), { name: MISSING_TRACK });
  it('a custom track that is no longer saved gets its own reason, not "unexpected error"', () => {
    const f = describeFailure(goneTrack(), 'race');
    expect(f.kind).toBe('track');
    expect(f.reason).toContain('pista personale');
    expect(f.reason).not.toBe(describeFailure(new Error('x'), 'race').reason);
    expect(f.detail).toBe(''); // the reason says it all, in the player's language
    expect(translateText(f.reason)).toContain('custom track');
    // the same words in any other error are not taken for it
    expect(failureKind(new Error('pista personale non trovata'))).toBe('other');
  });
  it('has an English text for every Italian one', () => {
    const errors = [new Error('WebGL'), new TypeError('Failed to fetch dynamically imported module'), new Error('x'), goneTrack()];
    const texts = new Set(['TORNA AL MENU', 'RICARICA']);
    for (const e of errors) for (const target of ['menu', 'race'] as const) {
      const f = describeFailure(e, target);
      texts.add(f.title).add(f.reason);
    }
    for (const it of texts) expect(translateText(it), it).not.toBe(it);
  });
});

describe('reload after a failed download', () => {
  const store = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } };
  };
  it('happens once: a second failure right after is shown, not retried', () => {
    const s = store();
    expect(shouldReloadOnce('download', 1_000_000, s)).toBe(true);
    expect(shouldReloadOnce('download', 1_002_000, s)).toBe(false);
    expect(shouldReloadOnce('download', 1_100_000, s)).toBe(true); // a later, separate failure
  });
  it('never happens for other failures, nor without storage to remember the attempt', () => {
    expect(shouldReloadOnce('webgl', 1, store())).toBe(false);
    expect(shouldReloadOnce('other', 1, store())).toBe(false);
    expect(shouldReloadOnce('download', 1, null)).toBe(false);
    expect(shouldReloadOnce('download', 1, { getItem: () => { throw new Error('blocked'); }, setItem: () => undefined })).toBe(false);
  });
});

describe('loading line of a race', () => {
  it('names the track the menu started, and only that one', () => {
    const saved = JSON.stringify({ key: 'spa', name: 'Spa-Francorchamps' });
    expect(loadingLine('spa', saved)).toBe('CARICAMENTO · SPA-FRANCORCHAMPS');
    expect(translateText(loadingLine('spa', saved))).toBe('LOADING · SPA-FRANCORCHAMPS');
    expect(loadingLine('monza', saved)).toBe(''); // a link to another track opened later
    expect(loadingLine(null, saved)).toBe('');
    expect(loadingLine('spa', null)).toBe('');
  });
  it('shows nothing for a damaged note', () => {
    for (const bad of ['', '{', 'null', '42', '{"key":"spa"}', '{"key":"spa","name":7}', '{"key":"spa","name":"  "}']) expect(loadingLine('spa', bad), bad).toBe('');
    expect(loadingLine('c', JSON.stringify({ key: 'c', name: 'x'.repeat(200) })).length).toBe('CARICAMENTO · '.length + 60);
  });
});
