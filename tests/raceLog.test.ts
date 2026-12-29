import { describe, expect, it } from 'vitest';
import { Engineer } from '../src/race/engineer';
import { RaceLog, type LogRacer } from '../src/race/raceLog';
import { recapLaps } from '../src/race/recapScreen';

const L = 1000;
interface R extends LogRacer { name: string; v: number; cls: number }
const racer = (name: string, v: number): R => ({ name, v, cls: 0, laps: 0, s: L - 10, crossedStart: false, finished: null, service: null });

/** cars at steady speeds round a lap of a kilometre; `at` = what happens at a time */
function race(racers: R[], totalLaps = 4) {
  const field = {
    t: 0, started: true, totalLaps, racers, player: racers[0], weather: { rain: 0 }, service: null as unknown, track: { length: L },
  };
  const log = new RaceLog<R>(field, L);
  const run = (seconds: number, each?: () => void): void => {
    for (let k = 0; k < Math.round(seconds * 50); k++) {
      field.t += 0.02;
      for (const r of racers) {
        if (r.service?.phase === 'box') continue;
        r.s += r.v * 0.02;
        if (r.s >= L) {
          r.s -= L;
          if (r.crossedStart) r.laps++; else r.crossedStart = true;
          if (r.laps === totalLaps && r.finished === null) r.finished = field.t - r.s / r.v;
        }
      }
      log.update();
      each?.();
    }
  };
  return { field, log, run };
}

describe('the log of a race', () => {
  it('gaps in seconds, and how they change in a lap', () => {
    const [me, fast, slow] = [racer('TU', 50), racer('A', 52), racer('B', 48)], { log, run } = race([me, fast, slow]);
    expect(log.gap(me, fast)).toBeNull();
    run(30); // a lap and a half
    // the one ahead covers the same distance in 50/52 of the time
    const p = log.at(me);
    expect(log.gap(me, fast)).toBeCloseTo(p * L * (1 / 50 - 1 / 52), 1);
    expect(log.trend(me, fast)).toBeCloseTo(L * (1 / 50 - 1 / 52), 1);
    expect(log.gap(slow, me)).toBeCloseTo(log.at(slow) * L * (1 / 48 - 1 / 50), 1);
    // two cars nose to tail, closer than the marks of the log
    const near = racer('C', 50), close = race([me, near]);
    near.s = me.s;
    near.laps = me.laps;
    near.crossedStart = true;
    near.s -= 5;
    close.run(3);
    expect(close.log.gap(near, me)).toBeCloseTo(0.1, 1);
    // nobody is behind a car that has not got there
    expect(log.gap(fast, me)).toBeNull();
  });

  it('places, lap times, stops and rain, as the summary tells them', () => {
    const [me, a] = [racer('TU', 50), racer('A', 49)], { field, log, run } = race([me, a]);
    run(25);
    field.weather.rain = 1;
    me.service = { phase: 'box' };
    run(5);
    me.service = { phase: 'pista' };
    run(20);
    field.weather.rain = 0;
    run(60);
    const laps = recapLaps(log as never, field.racers as never, me as never, 4);
    expect(laps.map((l) => l.place)).toEqual([1, 2, 2, 2]);
    expect(laps.map((l) => l.gained)).toEqual([0, -1, 0, 0]);
    expect(laps.map((l) => l.stop)).toEqual([false, true, false, false]);
    expect(laps.map((l) => l.rain)).toEqual([false, true, true, false]);
    expect(laps[1].time).toBeCloseTo(25, 1);
    expect(laps[0].time).toBeCloseTo(20, 1);
    expect(laps[3].gap).toBeCloseTo(me.finished! - a.finished!, 2);
    expect(laps.filter((l) => l.best)).toHaveLength(1);
    // the flag as it was timed, with the penalty in it
    expect(log.timeAt(me, 4)).toBe(me.finished);
  });
});

describe('the times of the line', () => {
  it('are the official ones, not those between two frames', () => {
    const me: R = { ...racer('TU', 50), lapStart: 0 }, { log, run } = race([me]);
    run(0.4, () => { if (me.crossedStart) me.lapStart = 0.2; });
    run(20, () => { if (me.laps === 1) me.lapStart = 20.234; });
    run(0.2);
    expect(log.lapTime(me, 1)).toBeCloseTo(20.034, 9);
  });
});

describe('the engineer', () => {
  const service = (loss: number, reason: string | null = null) => ({
    rules: { wear: true }, canStop: () => true, reasonToStop: () => reason, stopLoss: () => loss, tyreLaps: () => 1.5,
  });

  it('the cars around the player, the place after a stop, and a reason said once', () => {
    const [me, ahead, behind, last] = [racer('TU', 50), racer('A', 51), racer('B', 49), racer('C', 40)];
    for (const r of [me, ahead, behind, last]) r.service = { phase: 'pista' };
    const { field, log, run } = race([me, ahead, behind, last]);
    const said: string[] = [];
    const engineer = new Engineer(field as never, log as never, (text) => { said.push(text); });
    field.service = service(3);
    run(30, () => engineer.frame());
    expect(engineer.advice!.ahead!.name).toBe('A');
    expect(engineer.advice!.behind!.name).toBe('B');
    expect(engineer.advice!.behind!.gap).toBeGreaterThan(0);
    // B is within three seconds, C is not
    expect(engineer.advice!.rejoin).toBe(3);
    field.service = service(60, 'gomme');
    run(3, () => engineer.frame());
    expect(engineer.advice!.rejoin).toBe(4);
    expect(said).toEqual(['gomme finite: box a fine giro']);
    behind.service = { phase: 'corsia' };
    run(1, () => engineer.frame());
    expect(engineer.advice!.behind!.pits).toBe(true);
    expect(said).toContain('B ai box');
    // after the flag there is nothing left to say
    me.finished = 99;
    engineer.frame();
    expect(engineer.advice).toBeNull();
  });

  it('with more than one class, the gaps are to the cars of the player\'s', () => {
    const [me, other, mine] = [racer('TU', 50), racer('A', 50.5), racer('B', 52)];
    other.cls = 1;
    const { field, log, run } = race([me, other, mine]), engineer = new Engineer(field as never, log as never, () => {});
    run(10, () => engineer.frame());
    expect(engineer.advice!.ahead!.name).toBe('B');
    expect(engineer.advice!.behind).toBeNull();
    expect(engineer.advice!.rejoin).toBeNull();
  });
});
