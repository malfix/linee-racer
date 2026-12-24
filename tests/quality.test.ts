import { describe, expect, it } from 'vitest';
import { AutoQuality, FIXED_LEVEL, parseAutoQuality, QUALITY_CHOICES, QUALITY_LABEL, QUALITY_LEVELS, RETRY_MAX_S, RETRY_S } from '../src/render/quality';
import { sanitizeSetup } from '../src/menu/safe';
import { DEFAULT_SETUP } from '../src/setup';
import { parseRaceConfig } from '../src/race/config';
import { translateText } from '../src/i18n';

/** drive `seconds` at a steady frame time; returns every level change, with the second it came at */
function drive(q: AutoQuality, seconds: number, frameMs: number | ((level: number) => number)): { at: number; level: number }[] {
  const out: { at: number; level: number }[] = [];
  for (let t = 0; t < seconds * 1000;) {
    const ms = typeof frameMs === 'number' ? frameMs : frameMs(q.level);
    t += ms;
    const level = q.frame(ms);
    if (level !== null) out.push({ at: t / 1000, level });
  }
  return out;
}

describe('graphics quality steps (IMPOSTAZIONI → GRAFICA → QUALITÀ)', () => {
  it('each step costs less than the one before, and the first is the full picture', () => {
    expect(QUALITY_LEVELS[0]).toEqual({ scale: 1, samples: 4, glow: true, detail: true, mirror: true, spray: 1, roadGlow: true, marks: 1 });
    const cost = (l: (typeof QUALITY_LEVELS)[number]) => l.scale * l.scale * (1 + l.samples / 4) + (l.glow ? 1 : 0);
    for (let i = 1; i < QUALITY_LEVELS.length; i++) expect(cost(QUALITY_LEVELS[i])).toBeLessThan(cost(QUALITY_LEVELS[i - 1]));
    // the lines stay antialiased at every step: it is the look of the game
    for (const l of QUALITY_LEVELS) expect(l.samples).toBeGreaterThanOrEqual(2);
  });

  it('the manual choices are fixed steps, AUTOMATICA is the default', () => {
    expect(DEFAULT_SETUP.quality).toBe('auto');
    expect(FIXED_LEVEL.alta).toBe(0);
    expect(FIXED_LEVEL.bassa).toBe(QUALITY_LEVELS.length - 1);
    expect(FIXED_LEVEL.media).toBeGreaterThan(FIXED_LEVEL.alta);
    expect(FIXED_LEVEL.media).toBeLessThan(FIXED_LEVEL.bassa);
    for (const c of QUALITY_CHOICES) {
      expect(sanitizeSetup({ quality: c }).quality).toBe(c);
      expect(translateText(QUALITY_LABEL[c])).not.toBe(QUALITY_LABEL[c]);
    }
    for (const bad of ['ultra', 3, null, {}, ['alta']]) expect(sanitizeSetup({ quality: bad }).quality).toBe('auto');
  });

  it('?qualita= overrides the setup; anything else is ignored', () => {
    const env = { trackLength: 5000, cameras: 3 };
    const of = (url: string, quality?: string) => parseRaceConfig(new URLSearchParams(url), { camera: 0, difficulty: 'facile', quality }, env).quality;
    expect(of('', 'media')).toBe('media');
    expect(of('qualita=bassa', 'alta')).toBe('bassa');
    expect(of('qualita=<script>', 'alta')).toBe('alta');
    expect(of('qualita=9', undefined)).toBe('auto');
  });
});

describe('automatic quality', () => {
  it('a device that keeps 60 frames a second stays on the full picture', () => {
    const q = new AutoQuality();
    expect(drive(q, 120, 1000 / 60)).toEqual([]);
    expect(q.level).toBe(0);
  });

  it('120 and 144 Hz displays are not "slow", and neither is a steady 55', () => {
    for (const hz of [144, 120, 90, 55]) expect(drive(new AutoQuality(), 60, 1000 / hz)).toEqual([]);
  });

  it('steps down within a few seconds when the frame time stays over budget, one step at a time', () => {
    const q = new AutoQuality();
    const moves = drive(q, 30, 33.3);
    expect(moves.map((m) => m.level)).toEqual([1, 2, 3]);
    expect(moves[0].at).toBeLessThan(5);
    expect(q.level).toBe(QUALITY_LEVELS.length - 1);
    // nowhere further to go: it stays, without counting on
    expect(drive(q, 30, 33.3)).toEqual([]);
  });

  it('a slide show (under 10 frames a second) is slow too, not a run of hitches', () => {
    const q = new AutoQuality();
    expect(drive(q, 40, 180).map((m) => m.level)).toEqual([1, 2, 3]);
  });

  it('one long frame is a hitch: a tab coming back or a collection changes nothing', () => {
    const q = new AutoQuality();
    let n = 0;
    expect(drive(q, 120, () => (++n % 120 === 0 ? 400 : 1000 / 60))).toEqual([]);
  });

  it('one busy moment is not enough: two slow windows in a row are', () => {
    const q = new AutoQuality();
    let t = 0;
    // half a second at 30 fps every 10 s, 60 fps otherwise
    const moves = drive(q, 120, () => { const ms = t % 10000 < 500 ? 33.3 : 16.7; t += ms; return ms; });
    expect(moves).toEqual([]);
  });

  it('tries the higher step again after a smooth while, and keeps it when it holds', () => {
    const q = new AutoQuality(QUALITY_LEVELS.length, { level: 2, retry: RETRY_S });
    const moves = drive(q, 70, 16.7);
    expect(moves.map((m) => m.level)).toEqual([1, 0]);
    expect(moves[0].at).toBeGreaterThan(RETRY_S);
    expect(moves[0].at).toBeLessThan(RETRY_S + 4);
    expect(q.state).toEqual({ level: 0, retry: RETRY_S });
  });

  it('a step the device can not hold is given up at once, and tried again less and less often', () => {
    // smooth from step 1 down, 30 fps on the full picture
    const q = new AutoQuality();
    const moves = drive(q, 1500, (level) => (level === 0 ? 33.3 : 16.7));
    const ups = moves.filter((m) => m.level === 0);
    const downs = moves.filter((m) => m.level === 1);
    // every try is over within three seconds
    for (const up of ups) {
      const down = downs.find((d) => d.at > up.at)!;
      expect(down.at - up.at).toBeLessThan(3);
    }
    // 20 s, then 40, 80, 160, 320, 320 …
    const waits = ups.map((up, i) => up.at - downs[i].at);
    expect(waits.slice(0, 5).map((w) => Math.round(w / 10) * 10)).toEqual([20, 40, 80, 160, 320]);
    expect(q.state.retry).toBe(RETRY_MAX_S);
    // slow frames: a small share of the driving
    const slow = ups.reduce((sum, up) => sum + (downs.find((d) => d.at > up.at)!.at - up.at), 0);
    expect(slow / 1500).toBeLessThan(0.02);
  });

  it('a pause forgets the frames measured so far', () => {
    const q = new AutoQuality();
    for (let i = 0; i < 40; i++) {
      expect(drive(q, 2.5, 33.3)).toEqual([]); // not yet two full windows after the settling time
      q.settle();
    }
    expect(q.level).toBe(0);
  });

  it('the state kept between races survives damage', () => {
    expect(parseAutoQuality(JSON.stringify({ level: 2, retry: 160 }))).toEqual({ level: 2, retry: 160 });
    const top = { level: 0, retry: RETRY_S };
    for (const bad of [null, '', 'x', '[]', '7', '{"level":"2"}', '{"level":99}', '{"level":-1}', '{"level":1.5}', 'null']) expect(parseAutoQuality(bad)).toEqual(top);
    expect(parseAutoQuality('{"level":1,"retry":"soon"}')).toEqual({ level: 1, retry: RETRY_S });
    expect(parseAutoQuality('{"level":1,"retry":1e9}')).toEqual({ level: 1, retry: RETRY_MAX_S });
    expect(parseAutoQuality('{"level":1,"retry":0}')).toEqual({ level: 1, retry: RETRY_S });
    // started from a kept state, a slow device is not sent back to the top
    const q = new AutoQuality(QUALITY_LEVELS.length, parseAutoQuality('{"level":3,"retry":320}'));
    expect(drive(q, 300, 16.7)).toEqual([]);
  });
});
