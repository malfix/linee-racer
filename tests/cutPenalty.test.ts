import { describe, expect, it } from 'vitest';
import { classify, placeSettled, type Runner } from '../src/race/results';
import { CUT_PENALTY, CutWatch, Held, OFF_TRACK_HOLD, cutPenalty, wheelsOff, type CutEvent } from '../src/race/trackLimits';
import { MAX_STEP } from '../src/race/lapTimer';
import { Car } from '../src/physics/car';
import { Sim } from '../src/sim';
import { Track } from '../src/track/track';
import { carById } from '../src/realCars/catalogue';
import { RaceField } from '../src/opponents';
import { driverById } from '../src/drivers';
import { trackByKey } from '../src/tracks';

const WHEELS = [{ x: 1.3, y: 0.8 }, { x: 1.3, y: -0.8 }, { x: -1.3, y: 0.8 }, { x: -1.3, y: -0.8 }];

/**
 * Moves a car along a path at 40 m/s and 60 frames a second, the way the
 * game watches it: track limits, then the cut watch. Returns what it reported
 * and for how long all four wheels were off.
 */
function drive(track: Track, path: (u: number) => { x: number; z: number }, length: number, from: number): { events: CutEvent[]; off: number } {
  const dt = 1 / 60, step = 40 * dt;
  const held = new Held(OFF_TRACK_HOLD, 0);
  const watch = new CutWatch();
  const events: CutEvent[] = [];
  let hint = from, last: { s: number; x: number; z: number } | null = null, off = 0;
  for (let d = 0; d <= length; d += step) {
    const p = path(d / length), n = path(Math.min(1, (d + 1) / length));
    const q = track.closest(p.x, p.z, hint);
    hint = q.index;
    const car = { x: p.x, z: p.z, heading: Math.atan2(n.x - p.x, n.z - p.z), wheels: WHEELS };
    const all = wheelsOff(track, car, hint) === 4;
    held.update(dt, all);
    if (held.on) off += dt;
    if (last) {
      let ds = q.s - last.s;
      if (ds > track.length / 2) ds -= track.length;
      if (ds < -track.length / 2) ds += track.length;
      const ev = watch.update(all, held.on, ds, Math.hypot(p.x - last.x, p.z - last.z), MAX_STEP);
      if (ev) events.push(ev);
    }
    last = { s: q.s, x: p.x, z: p.z };
  }
  return { events, off };
}

describe('shortcuts in a race', () => {
  const track = new Track(trackByKey('monza').data);
  const S = track.samples, n = S.length;
  /** the sample where the road bends most between two distances along the lap */
  const tightest = (s0: number, s1: number): number => {
    let best = track.indexAtS(s0);
    for (let i = best; S[i].s < s1; i++) if (Math.abs(S[i].k) > Math.abs(S[best].k)) best = i;
    return best;
  };

  it('straight across the first chicane of Monza is a shortcut, charged once', () => {
    // from the middle of the road before the chicane to the middle of the road after it
    const apex = tightest(400, 1100);
    const a = S[(apex - 60 + n) % n], b = S[(apex + 60) % n];
    const chord = Math.hypot(b.x - a.x, b.z - a.z);
    expect(chord).toBeLessThan(240 - 3); // the road is longer than the way across
    const run = drive(track, (u) => ({ x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u }), chord, (apex - 60 + n) % n);
    expect(run.off).toBeGreaterThan(0.3);
    expect(run.events.length).toBe(1);
    expect(cutPenalty(run.events[0], 40)).toBeLessThanOrEqual(CUT_PENALTY + 3);
  });

  /** 400 m of a lap from sample i0, `off` metres beyond the kerb on one side (+1 / -1) */
  const beside = (t: Track, i0: number, sd: number, off: number) => (u: number) => {
    const T = t.samples, m = T.length;
    const f = i0 + u * 200, i = Math.floor(f), w = f - i;
    const p = T[i % m], q = T[(i + 1) % m];
    const lp = sd * (p.hw + t.kerbWidth + off), lq = sd * (q.hw + t.kerbWidth + off);
    const ax = p.x + p.nx * lp, az = p.z + p.nz * lp, bx = q.x + q.nx * lq, bz = q.z + q.nz * lq;
    return { x: ax + (bx - ax) * w, z: az + (bz - az) * w };
  };
  /** length of a path sampled every 2 m */
  const lengthOf = (path: (u: number) => { x: number; z: number }) => {
    let len = 0;
    for (let k = 0; k < 200; k++) {
      const a = path(k / 200), b = path((k + 1) / 200);
      len += Math.hypot(b.x - a.x, b.z - a.z);
    }
    return len;
  };

  it('running wide on the outside of a bend is not a shortcut, the inside of it is', () => {
    let bends = 0;
    for (const key of ['monza', 'spa', 'silverstone', 'suzuka', 'spielberg']) {
      const t = new Track(trackByKey(key).data), T = t.samples;
      for (let i0 = 0; i0 < T.length - 200; i0 += 100) {
        // stretches that bend one way only, and clearly
        let left = 0, right = 0;
        for (let i = i0; i < i0 + 200; i++) {
          if (T[i].k > 1 / 400) left++;
          if (T[i].k < -1 / 400) right++;
        }
        if (Math.min(left, right) > 0 || Math.max(left, right) < 60) continue;
        const where = `${key} s ${T[i0].s.toFixed(0)}`;
        // the outside is the long way round
        const out = lengthOf(beside(t, i0, 1, 4)) > lengthOf(beside(t, i0, -1, 4)) ? 1 : -1;
        const wide = drive(t, beside(t, i0, out, 4), 400, i0);
        expect(wide.off, where).toBeGreaterThan(5);
        expect(wide.events, `outside, ${where}`).toEqual([]);
        const inside = drive(t, beside(t, i0, -out, 4), 400, i0);
        expect(inside.events, `inside, ${where}`).toEqual([{ kind: 'cut' }]);
        bends++;
      }
    }
    expect(bends).toBeGreaterThan(8);
  });

  it('beside a straight nothing is gained: no penalty for a trip on the grass', () => {
    const i0 = track.indexAtS(100); // the main straight
    for (const sd of [1, -1]) expect(drive(track, beside(track, i0, sd, 3), 400, i0).events).toEqual([]);
  });

  it('a leap to another part of the lap is charged with the road it skipped', () => {
    const watch = new CutWatch();
    expect(watch.update(false, false, 2, 2, MAX_STEP)).toBeNull();
    const ev = watch.update(true, true, 900, 30, MAX_STEP);
    expect(ev).toEqual({ kind: 'jump', metres: 900 });
    // 900 m at 45 m/s are 20 s, on top of the penalty of a cut
    expect(cutPenalty(ev!, 45)).toBe(CUT_PENALTY + 20);
    expect(cutPenalty({ kind: 'cut' }, 45)).toBe(CUT_PENALTY);
    // a car that had hardly moved is not charged minutes
    expect(cutPenalty(ev!, 0)).toBe(CUT_PENALTY + 90);
    // being carried backwards (a reset to an earlier point) is no gain
    expect(watch.update(false, false, -900, 0, MAX_STEP)).toBeNull();
  });
});

describe('race results with a time penalty', () => {
  const L = 4000;
  const car = (name: string, o: Partial<Runner>): Runner & { name: string } => ({ name, laps: 0, s: 0, crossedStart: true, finished: null, best: null, ...o });

  it('a rival that takes the flag within the penalty finishes ahead', () => {
    const me = car('me', { laps: 3, finished: 300 + 5, penalty: 5 });
    const racers = [me, car('a', { laps: 3, finished: 302 }), car('b', { laps: 3, finished: 309 })];
    const rows = classify(racers, { totalLaps: 3, length: L, t: 310 });
    expect(rows.map((r) => [r.pos, r.racer.name, r.time])).toEqual([[1, 'a', '5:02.000'], [2, 'me', '+3.000'], [3, 'b', '+7.000']]);
  });

  it('first over the line with a penalty: the place is open until the cars within it are in', () => {
    // the flag at 300 s with 10 s of penalty; a rival 150 m from the line at 40 m/s, another a lap down
    const me = car('me', { laps: 3, finished: 310, penalty: 10 });
    const near = car('near', { laps: 2, s: L - 150 });
    const far = car('far', { laps: 1, s: 2000 });
    const racers = [me, near, far];
    expect(placeSettled(racers, me, 300)).toBe(false);
    // on its way to the line before 310: counted ahead already
    expect(classify(racers, { totalLaps: 3, length: L, t: 300 }).map((r) => r.racer.name)).toEqual(['near', 'me', 'far']);
    near.laps = 3; near.s = 20; near.finished = 303.8;
    expect(placeSettled(racers, me, 304)).toBe(false); // 'far' could still… not in 6 s, but the clock decides
    expect(placeSettled(racers, me, 310)).toBe(true);
    const rows = classify(racers, { totalLaps: 3, length: L, t: 310 });
    expect(rows.map((r) => [r.pos, r.racer.name])).toEqual([[1, 'near'], [2, 'me'], [3, 'far']]);
    expect(rows[1].time).toBe('+6.200');
  });

  it('without a penalty the place is final at the flag, and a slow rival stays behind', () => {
    const me = car('me', { laps: 3, finished: 300 });
    const racers = [me, car('close', { laps: 2, s: L - 5 })];
    expect(placeSettled(racers, me, 300)).toBe(true);
    expect(classify(racers, { totalLaps: 3, length: L, t: 300 })[0].racer.name).toBe('me');
    expect(placeSettled(racers, car('x', {}), 300)).toBe(false); // still racing: nothing to settle
  });

  it('the field adds the penalty to the race time at the flag, and only while racing', () => {
    const track = new Track(trackByKey('monza').data);
    const car0 = new Car(carById('ferrari-f2004').params);
    const field = new RaceField(track, { car: car0, sim: new Sim(car0, track), entry: carById('ferrari-f2004'), driver: driverById('nauda') }, 1, 1, undefined, 'facile');
    field.penalise(5); // on the grid: the race has not started
    expect(field.player.penalty).toBe(0);
    while (!field.started) field.step(1 / 120);
    field.penalise(5);
    field.penalise(5);
    expect(field.player.penalty).toBe(10);
    // carry the player round the lap: over the line, half way, over the line again
    const put = (s: number) => {
      const smp = track.samples[track.indexAtS(s)];
      car0.reset(smp.x, smp.z, track.headingAt(track.indexAtS(s)));
      field.player.hint = track.indexAtS(s);
      for (let k = 0; k < 60; k++) field.step(1 / 120);
    };
    put(track.length - 5); put(5); put(track.length * 0.5); put(track.length - 5);
    const before = field.t;
    put(5);
    expect(field.player.finished).not.toBeNull();
    expect(field.player.finished!).toBeGreaterThan(before + 10 - 0.5);
    expect(field.player.finished!).toBeLessThan(field.t + 10 + 1e-6);
    field.penalise(5); // after the flag
    expect(field.player.penalty).toBe(10);
  });
});
