import { describe, expect, it } from 'vitest';
import { CUE_ATTACK, CueGate, cueLength, cuePeak, cueRootHz, CUES, noteEnvelope, renderCue, type CueName } from '../src/cues';
import { MINOR, songFor } from '../src/music';
import { peak } from './helpers/engineRender';

const NAMES = Object.keys(CUES) as CueName[];
const SR = 48000;

describe('event cues: what they are', () => {
  it('every cue is short and well under full scale', () => {
    for (const name of NAMES) {
      expect(cueLength(CUES[name]), name).toBeLessThanOrEqual(1.4);
      expect(cuePeak(CUES[name]), name).toBeLessThanOrEqual(0.5);
      expect(peak(renderCue(CUES[name], 440, SR)), name).toBeLessThanOrEqual(cuePeak(CUES[name]) + 1e-6);
      expect(peak(renderCue(CUES[name], 440, SR)), name).toBeGreaterThan(0.02);
    }
  });

  it('menu blips are very quiet and very short next to the race signals', () => {
    for (const ui of ['move', 'select', 'back'] as const) {
      expect(cuePeak(CUES[ui])).toBeLessThanOrEqual(0.06);
      expect(cueLength(CUES[ui])).toBeLessThan(0.2);
      expect(cuePeak(CUES[ui])).toBeLessThan(cuePeak(CUES.light) / 4);
    }
  });

  it('the go is the light an octave up and longer; lights a second apart never overlap', () => {
    expect(CUES.go.notes[0].semi - CUES.light.notes[0].semi).toBe(12);
    expect(cueLength(CUES.go)).toBeGreaterThan(cueLength(CUES.light) * 2);
    expect(cueLength(CUES.light)).toBeLessThan(0.5);
  });

  it('a note starts and ends in silence (no clicks)', () => {
    for (const name of NAMES) {
      for (const n of CUES[name].notes) {
        expect(noteEnvelope(n, 0)).toBe(0);
        expect(noteEnvelope(n, CUE_ATTACK)).toBeCloseTo(n.gain, 9);
        expect(noteEnvelope(n, n.len - 1e-4)).toBeLessThan(n.gain * 0.002);
        expect(noteEnvelope(n, n.len)).toBe(0);
      }
    }
  });

  it('the root follows the key of the song, within one octave above A4', () => {
    expect(cueRootHz(null)).toBe(440);
    expect(cueRootHz(33)).toBeCloseTo(440, 9); // A1
    expect(cueRootHz(36)).toBeCloseTo(440 * 2 ** (3 / 12), 9); // C2
    for (let m = 20; m < 60; m++) {
      const hz = cueRootHz(m);
      expect(hz).toBeGreaterThanOrEqual(440);
      expect(hz).toBeLessThan(880);
      // same pitch class as the song's root: a whole number of octaves apart
      const octaves = Math.log2(hz / (440 * 2 ** ((m - 69) / 12)));
      expect(Math.abs(octaves - Math.round(octaves))).toBeLessThan(1e-9);
    }
    expect(cueRootHz(songFor(1234, 'gara').root)).toBeGreaterThanOrEqual(440);
  });

  it('every pitch is a note of the song\'s minor scale: a cue cannot clash with the music', () => {
    for (const name of NAMES) {
      for (const n of CUES[name].notes) expect(MINOR, `${name} ${n.semi}`).toContain(((n.semi % 12) + 12) % 12);
    }
  });
});

describe('event cues: one at a time', () => {
  it('nothing sounding: a cue starts now', () => {
    expect(new CueGate().ask('best', 5)).toEqual({ start: 5, cut: false });
  });

  it('best lap and new car at the same line: the second waits for the first, they never overlap', () => {
    const g = new CueGate();
    const a = g.ask('best', 10)!;
    const b = g.ask('unlock', 10)!;
    expect(b.cut).toBe(false);
    expect(b.start).toBeGreaterThanOrEqual(a.start + cueLength(CUES.best));
    expect(b.start - 10).toBeLessThan(1);
  });

  it('the same cue is not repeated at once', () => {
    const g = new CueGate();
    expect(g.ask('void', 1)).not.toBeNull();
    expect(g.ask('void', 1.2)).toBeNull();
    expect(g.ask('void', 1 + CUES.void.gap + 0.01)).not.toBeNull();
  });

  it('a more important cue cuts the one sounding; a less important one is dropped', () => {
    const g = new CueGate();
    g.ask('void', 0);
    expect(g.ask('flag', 0.1)).toEqual({ start: 0.1, cut: true });
    expect(g.ask('best', 0.3)).toBeNull(); // under the flag
    expect(g.ask('best', 0.1 + cueLength(CUES.flag) + 0.01)).not.toBeNull(); // after it
  });

  it('menu blips replace each other and never play under a race signal', () => {
    const g = new CueGate();
    expect(g.ask('move', 0)).toEqual({ start: 0, cut: false });
    expect(g.ask('select', 0.01)).toEqual({ start: 0.01, cut: true });
    g.ask('win', 1);
    expect(g.ask('move', 1.2)).toBeNull();
    expect(g.ask('select', 1.3)).toBeNull();
    expect(g.ask('move', 1 + cueLength(CUES.win) + 0.01)).not.toBeNull();
  });

  it('holding a direction in a menu: one blip per step, none stacked', () => {
    const g = new CueGate();
    let played = 0, cuts = 0;
    for (let i = 0; i < 19; i++) {
      const r = g.ask('move', i * 0.11);
      if (r) { played++; if (r.cut) cuts++; }
    }
    expect(played).toBe(19);
    expect(cuts).toBe(0); // each blip is over before the next
    // a burst inside one frame plays once
    expect(g.ask('move', 5)).not.toBeNull();
    expect(g.ask('move', 5.001)).toBeNull();
  });

  it('a storm of events never plays two cues at once and never queues far ahead', () => {
    const g = new CueGate();
    let spans: [number, number][] = [];
    let seed = 3;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let played = 0;
    for (let t = 0; t < 30; t += 0.016) {
      const name = NAMES[Math.floor(rnd() * NAMES.length)];
      if (rnd() > 0.2) continue;
      const r = g.ask(name, t);
      if (!r) continue;
      played++;
      expect(r.start - t).toBeLessThanOrEqual(2.1);
      // a cut ends what sounds now and removes what was waiting
      if (r.cut) spans = spans.filter((s) => s[0] < t).map((s) => [s[0], Math.min(s[1], t)]);
      for (const s of spans) expect(r.start, `${name} at ${t.toFixed(2)}`).toBeGreaterThanOrEqual(s[1] - 1e-9);
      spans.push([r.start, r.start + cueLength(CUES[name])]);
    }
    expect(played).toBeGreaterThan(10);
  });

  it('reset forgets what was sounding', () => {
    const g = new CueGate();
    g.ask('win', 0);
    g.reset();
    expect(g.ask('move', 0.1)).toEqual({ start: 0.1, cut: false });
  });
});
