import { describe, expect, it } from 'vitest';
import { Car, type CarInput } from '../src/physics/car';
import { Sim } from '../src/sim';
import { Track, TRACK_ANELLO } from '../src/track/track';
import { CARS } from '../src/cars';
import { collideCars, COUNTDOWN, DIFFICULTIES, DIFFICULTY, RaceField, rivalPace, type Difficulty, type Racer } from '../src/opponents';
import { freshField } from '../src/race/fieldReset';
import { AI_TICK_STEPS, Autopilot } from '../src/ai/autopilot';
import { driverById } from '../src/drivers';
import { TRACKS } from '../src/tracks';

const DT = 1 / 1000;
const ON_GRID: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 1 };
const LINE_UP = ['arost', 'soeb', 'lamilton'];

interface RaceRun {
  field: RaceField;
  events: string[];
  /** contacts the player took from a car behind it: [race clock, speed change m/s] */
  hitsFromBehind: [number, number][];
}

/**
 * A race run like the game runs it: frames of 1/fps, each with as many 1 ms
 * physics steps as fit. `drive` gives the player's controls once per frame
 * (null = the car waits on the grid); the race ends when `until` says so.
 */
function runRace(
  field: RaceField,
  opts: { fps?: number; drive?: ((dt: number) => CarInput) | null; until?: (f: RaceField) => boolean; maxSeconds?: number },
): RaceRun {
  const fps = opts.fps ?? 60;
  const until = opts.until ?? ((f) => f.racers.every((r) => r.finished !== null));
  const me = field.player;
  const run: RaceRun = { field, events: [], hitsFromBehind: [] };
  let acc = 0, lastHit = -9;
  for (let f = 0; f < fps * (opts.maxSeconds ?? 400) && !until(field); f++) {
    run.events.push(...field.frame());
    const ctl = opts.drive ? opts.drive(1 / fps) : ON_GRID;
    acc += 1 / fps;
    while (acc >= DT) {
      // racer 0 is stepped by the game, unless the test gave it a driver of the field's own
      if (!me.ai) me.sim.step(DT, field.started ? ctl : ON_GRID);
      field.step(DT);
      acc -= DT;
      if (field.playerHit > 0) {
        const L = field.track.length;
        const behind = field.racers.some((r) => {
          if (r === me) return false;
          const gap = (((me.s - r.s) % L) + L) % L; // how far behind the player it is
          return gap > 2.5 && gap < 8;
        });
        if (behind && field.t - lastHit > 0.5) run.hitsFromBehind.push([field.t, field.playerHit]);
        if (behind) lastHit = field.t;
        field.playerHit = 0;
      }
    }
  }
  run.events.push(...field.frame());
  return run;
}

// a road car: on the ring a Formula 1 car is flat out everywhere and every driver laps the same
const F40 = CARS.find((c) => c.id === 'ferrari-f40')!;

function newField(laps: number, level: Difficulty, ids = LINE_UP, entry = CARS[0]): RaceField {
  const track = new Track(TRACK_ANELLO);
  const car = new Car(entry.params);
  return new RaceField(track, { car, sim: new Sim(car, track), entry }, 3, laps, ids.map(driverById), level);
}

/** a stand-in for the player: the autopilot at a share of the limit, blind to the other cars */
function standIn(field: RaceField, grip: number, braking = 0.6): (dt: number) => CarInput {
  const pilot = new Autopilot(field.track);
  pilot.aggression = grip;
  pilot.braking = braking;
  return (dt) => pilot.drive(field.player.car, field.player.hint, dt);
}

const rivals = (f: RaceField): Racer[] => f.racers.filter((r) => r.ai);

describe('opponents', () => {
  it('car contacts conserve momentum and separate the cars', () => {
    const a = new Car(), b = new Car();
    a.reset(0, 0, 0); b.reset(0, 3.0, 0); // b 3 m ahead (overlapping rear/front circles)
    a.setSpeed(20); b.setSpeed(10);
    const p0 = a.p.mass * a.vx + b.p.mass * b.vx;
    collideCars([a, b]);
    const p1 = a.p.mass * a.vx + b.p.mass * b.vx;
    expect(Math.abs(p1 - p0) / p0).toBeLessThan(0.01);
    expect(b.vx).toBeGreaterThan(10);
    expect(a.vx).toBeLessThan(20);
  });

  // fixed AI drivers: both line-ups once left an AI stuck after a spin (circling on
  // the grass / driving away from the track) — the race must still be completed by all
  it.each([
    ['arost', 'soeb', 'lamilton'],
    ['merstappen', 'sogier', 'settel'],
  ])('a short race (AI drivers %s, %s, %s): grid, countdown, AI laps, positions', (...ids: string[]) => {
    const field = newField(1, 'medio', ids);
    expect(field.racers.length).toBe(4);
    expect(field.player.name).toBe('TU');
    // the player is driven by an autopilot here too, to finish the race
    const { events } = runRace(field, { drive: standIn(field, 0.5) });
    const st = field.standings();
    console.log(`standings: ${st.map((r) => `${r.name} ${r.finished?.toFixed(2)} best ${r.best?.toFixed(1)}`).join(' | ')}`);
    expect(events).toContain('player-finish');
    expect(events.filter((e) => e.startsWith('finish:')).length).toBe(3);
    // one lap is a whole race: everybody is classified, in the order of the flag
    for (const r of field.racers) expect(r.laps, r.name).toBe(1);
    expect(st.map((r) => r.finished)).toEqual(st.map((r) => r.finished).sort((a, b) => a! - b!));
    // nobody left the road for good or hit anything hard on the way
    for (const r of rivals(field)) expect(r.sim.hits, r.name).toBe(0);
  });

  it('the start: nobody moves during the countdown, everybody leaves at the same physics step', () => {
    const field = newField(1, 'difficile');
    const grid = field.racers.map((r) => [r.car.x, r.car.z]);
    // 3.4 s at an awkward frame rate: still on the grid
    runRace(field, { fps: 47, until: (f) => f.t >= -0.1 });
    expect(field.started).toBe(false);
    field.racers.forEach((r, i) => expect(Math.hypot(r.car.x - grid[i][0], r.car.z - grid[i][1]), r.name).toBeLessThan(0.05));
    // one second of race: the grid pulls away in order, no car touches the one ahead
    const hits: number[] = [];
    runRace(field, { fps: 47, drive: () => ({ throttle: 1, brake: 0, steer: 0, handbrake: 0 }), until: (f) => { if (f.playerHit > 0) hits.push(f.playerHit); return f.t >= 2; } });
    expect(field.started).toBe(true);
    for (const r of field.racers) expect(r.car.speed, r.name).toBeGreaterThan(5);
    expect(hits).toEqual([]);
    expect(COUNTDOWN).toBeGreaterThan(3);
  });

  it('the AI drives the same race at 30, 60 and 144 frames per second', () => {
    // the player waits on the grid: only the AI race, timed on the simulation clock
    const result = (fps: number) => {
      const field = newField(1, 'difficile');
      runRace(field, { fps, until: (f) => rivals(f).every((r) => r.finished !== null) });
      return rivals(field).map((r) => ({ name: r.name, finished: r.finished, best: r.best }));
    };
    const at60 = result(60);
    for (const r of at60) expect(r.finished, r.name).not.toBeNull();
    // the flag is timed inside the physics step, not rounded to a frame or to a decision of the AI
    const offGrid = (t: number) => Math.abs(t * 62.5 - Math.round(t * 62.5)) / 62.5;
    expect(at60.some((r) => offGrid(r.finished!) > 0.0015)).toBe(true);
    // not close: identical, to the last digit
    expect(result(30)).toEqual(at60);
    expect(result(144)).toEqual(at60);
  });

  it('difficulty: the field laps faster from easy to medium to hard', () => {
    const laps: Record<string, number[]> = {};
    for (const level of DIFFICULTIES) {
      const field = newField(1, level, LINE_UP, F40);
      runRace(field, { until: (f) => rivals(f).every((r) => r.finished !== null) });
      for (const r of rivals(field)) expect(r.laps, `${level} ${r.name}`).toBe(1);
      for (const r of rivals(field)) expect(r.sim.hits, `${level} ${r.name}`).toBe(0);
      // the skills are spread over the level's range, the slowest first on the grid
      expect(rivals(field).map((r) => r.skill)).toEqual([DIFFICULTY[level].min, (DIFFICULTY[level].min + DIFFICULTY[level].max) / 2, DIFFICULTY[level].max]);
      laps[level] = rivals(field).map((r) => r.best!);
    }
    const show = (l: number[]) => l.map((x) => x.toFixed(1)).join(' ');
    console.log(`AI laps: easy ${show(laps.facile)} · medium ${show(laps.medio)} · hard ${show(laps.difficile)} · expert ${show(laps.esperto)}`);
    // the car to beat and the back marker are both quicker at each level (the clean-air
    // bands against the reference lap are in tests/difficulty.test.ts)
    expect(Math.min(...laps.medio)).toBeLessThan(Math.min(...laps.facile) - 1);
    expect(Math.min(...laps.difficile)).toBeLessThan(Math.min(...laps.medio) - 1);
    expect(Math.max(...laps.medio)).toBeLessThan(Math.max(...laps.facile) - 1);
    expect(Math.max(...laps.difficile)).toBeLessThan(Math.max(...laps.medio) - 1);
    expect(Math.min(...laps.esperto)).toBeLessThan(Math.min(...laps.difficile) - 1);
    expect(Math.max(...laps.esperto)).toBeLessThan(Math.max(...laps.difficile) - 1);
  });

  it('what it takes to win: a tidy, unhurried driver wins on FACILE from the back of the grid, and not on MEDIO', () => {
    // the stand-in: the autopilot at 55% of the limit, braking early (a lap about a quarter off the limit),
    // entered as a driver of the field so that it sees the traffic like the others
    const race = (level: Difficulty) => {
      const field = newField(1, level, LINE_UP, F40);
      const me = field.player;
      me.ai = new Autopilot(field.track);
      me.ai.aggression = 0.55;
      me.ai.braking = 0.6;
      runRace(field, {});
      return { pos: field.standings().indexOf(me) + 1, t: me.finished!, field };
    };
    const easy = race('facile'), medium = race('medio'), hard = race('difficile'), expert = race('esperto');
    console.log(`stand-in at 0.55: easy P${easy.pos} (${easy.t.toFixed(1)} s) · medium P${medium.pos} · hard P${hard.pos}`);
    expect(easy.pos).toBe(1);
    // on MEDIO that pace is the one of the slowest opponent: from the back of the grid it wins nothing
    expect(medium.pos).toBeGreaterThan(1);
    expect(medium.t - medium.field.standings()[0].finished!).toBeLessThan(12); // in the race, though: the leader in sight
    expect(hard.pos).toBe(4);
    expect(expert.pos).toBe(4);
    // a first race is short: one lap of the ring, grid start included
    expect(easy.t).toBeLessThan(120);
  });

  it('a slow car ahead is passed, not rammed: the faster field starts behind it', () => {
    const field = newField(1, 'difficile');
    // the player on pole, the pole sitter at the back
    const me = field.player, pole = field.racers[1];
    const swap = <K extends 'hint' | 's' | 'lastS'>(k: K) => { [me[k], pole[k]] = [pole[k], me[k]]; };
    const a = [me.car.x, me.car.z, me.car.heading], b = [pole.car.x, pole.car.z, pole.car.heading];
    me.car.reset(b[0], b[1], b[2]);
    pole.car.reset(a[0], a[1], a[2]);
    swap('hint'); swap('s'); swap('lastS');
    // it drives slowly and brakes very early, blind to the cars behind
    const { hitsFromBehind } = runRace(field, { drive: standIn(field, 0.3, 0.35) });
    console.log(`hits from behind: ${hitsFromBehind.map(([t, dv]) => `${t.toFixed(1)}s ${dv.toFixed(2)} m/s`).join(', ') || 'none'}`);
    // no hit harder than a touch (1 m/s of speed change), and all three found the way past
    expect(hitsFromBehind.filter(([, dv]) => dv > 1)).toEqual([]);
    expect(field.standings().indexOf(me)).toBe(3);
    for (const r of rivals(field)) expect(r.sim.hits, r.name).toBe(0);
  });

  it('the opponents ease off with a car the autopilot could not lap cleanly on that track', () => {
    expect(rivalPace({ lap: 150, clean: true })).toBe(1);
    expect(rivalPace({ lap: 150, clean: false })).toBe(0.85);
    expect(rivalPace({ lap: null, clean: false })).toBe(0.85);
    expect(rivalPace(undefined)).toBe(1); // a custom track, a car just added: nothing known
    const track = new Track(TRACK_ANELLO);
    const car = new Car(F40.params);
    const field = new RaceField(track, { car, sim: new Sim(car, track), entry: F40 }, 3, 1, LINE_UP.map(driverById), 'difficile', 0.85);
    // the pace is eased, the skill shown in the results is the level's own
    expect(rivals(field).map((r) => r.ai!.aggression)).toEqual(rivals(field).map((r) => r.skill! * 0.85));
    expect(rivals(field).map((r) => r.skill)).toEqual(rivals(newField(1, 'difficile')).map((r) => r.skill));
    expect(freshField(field, { car, sim: field.player.sim }).pace).toBe(0.85);
  });

  // after a spin or a hit the car can face anywhere: pure pursuit alone drove the lap backwards
  // (2 km against the traffic at Jeddah) or sat against the wall
  it.each([
    ['backwards on the ring', 'anello', Math.PI, 0],
    ['backwards between the walls of Monaco', 'monaco', Math.PI, 0],
    ['nose into the wall at Monaco', 'monaco', -0.45 * Math.PI, 1],
  ] as const)('an opponent left %s turns round and rejoins', (_what, trackKey, turned, atWall) => {
    const track = new Track(trackKey === 'anello' ? TRACK_ANELLO : TRACKS.find((t) => t.key === trackKey)!.data);
    const car = new Car(F40.params);
    const sim = new Sim(car, track);
    sim.autoReverse = true;
    const ai = new Autopilot(track);
    ai.aggression = DIFFICULTY.medio.max;
    const i0 = track.indexAtS(200), smp = track.samples[i0];
    const lat = atWall * (smp.hw - 0.6);
    car.reset(smp.x + smp.nx * lat, smp.z + smp.nz * lat, track.headingAt(i0) + turned);
    if (atWall) car.setSpeed(8);
    let hint = i0, ctl = ai.drive(car, hint, 0.016), back = 0, rejoined: number | null = null;
    for (let k = 0; k < 40_000 && rejoined === null; k++) {
      if (k % AI_TICK_STEPS === 0) {
        const q = track.closest(car.x, car.z, hint);
        hint = q.index;
        const gone = q.s - 200;
        back = Math.max(back, -gone);
        const facing = Math.sin(car.heading) * track.samples[hint].tx + Math.cos(car.heading) * track.samples[hint].tz;
        if (gone > 50 && car.vx > 10 && facing > 0.9 && Math.abs(q.lateral) < track.halfWidth(hint)) rejoined = k / 1000;
        ctl = ai.drive(car, hint, 0.016);
      }
      sim.step(DT, ctl);
    }
    console.log(`${trackKey}: ${rejoined === null ? 'never rejoined' : `racing again after ${rejoined.toFixed(1)} s`}, ${back.toFixed(0)} m the wrong way`);
    expect(rejoined).not.toBeNull();
    expect(rejoined!).toBeLessThan(30);
    expect(back).toBeLessThan(40);
  });
});
