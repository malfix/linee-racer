import { describe, expect, it } from 'vitest';
import { Autopilot } from '../src/ai/autopilot';
import { RaceField, type FieldOptions } from '../src/opponents';
import { Car, type CarInput } from '../src/physics/car';
import { MERGE, PIT_SPEED, PitLane } from '../src/pitLane';
import { freshField } from '../src/race/fieldReset';
import { qualify } from '../src/race/qualifying';
import { FUEL_WEIGHT } from '../src/raceService';
import { carById } from '../src/realCars/catalogue';
import { Sim } from '../src/sim';
import { Track } from '../src/track/track';
import { trackByKey, TRACKS } from '../src/tracks';

const ON_GRID: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 1 };
const monza = new Track(trackByKey('monza').data);
const WEAR = { wear: true, fuel: 'tutta', damage: true } as const;

/** a race with the player's car driven by an autopilot, as the game runs it */
function race(options: FieldOptions, { laps = 3, opponents = 3, track = monza, carId = 'ferrari-f40' } = {}) {
  const entry = carById(carId), car = new Car(entry.params), sim = new Sim(car, track);
  const field = new RaceField(track, { car, sim, entry }, opponents, laps, undefined, 'medio', 1, undefined, options);
  const me = new Autopilot(track);
  me.aggression = 0.7;
  me.braking = 0.8;
  let ctl = ON_GRID;
  return {
    field, car, sim, entry,
    run(seconds: number, each: () => boolean | void = () => {}) {
      for (let i = 0; i < seconds * 1000; i++) {
        if (i % 16 === 0) {
          ctl = field.playerCtl ?? (field.started ? me.drive(car, field.player.hint, 0.016) : ON_GRID);
          if (each()) return;
        }
        sim.step(0.001, ctl);
        field.step(0.001);
      }
    },
  };
}

describe('the pit lane', () => {
  it('on every circuit: it starts before the line and ends after it, all the boxes are before the line, and nothing jumps', () => {
    for (const entry of TRACKS) {
      const t = new Track(entry.data), lane = new PitLane(t, 8), before = t.length - lane.entry;
      expect(lane.length, entry.key).toBeGreaterThan(before + 50);
      for (let k = 0; k < 8; k++) {
        expect(lane.box(k), entry.key).toBeGreaterThan(MERGE);
        expect(lane.box(k), entry.key).toBeLessThan(before);
      }
      let last = lane.pose(0, 1);
      for (let u = 1; u <= lane.length; u++) {
        const p = lane.pose(u, 1), step = Math.hypot(p.x - last.x, p.z - last.z);
        expect(step, `${entry.key} ${u}`).toBeGreaterThan(0.5);
        expect(step, `${entry.key} ${u}`).toBeLessThan(1.7);
        last = p;
      }
    }
  });

  it('where the road has walls there is no strip beside it', () => {
    expect(new PitLane(new Track(trackByKey('monaco').data), 4).beside).toBe(false);
    expect(new PitLane(monza, 4).beside).toBe(true);
  });
});

describe('a race with tyres, fuel and stops', () => {
  it('a plain race has none of it, and its cars are untouched', () => {
    const { field, car, entry } = race({});
    expect(field.service).toBeNull();
    expect(car.p.mass).toBe(entry.params.mass);
    expect(car.wearRate).toBe(0);
  });

  it('a set wears out at about the rate it is meant to, the fuel goes with it, and a stop gives both back', () => {
    const r = race({ service: WEAR });
    const { field, car, entry } = r, st = field.player.service!;
    expect(car.p.mass).toBeCloseTo(entry.params.mass * (1 + FUEL_WEIGHT * 1.15), 0);
    const phases = new Set<string>();
    let worn = 0, fuel = 0, fastest = 0, stood = 0;
    r.run(400, () => {
      if (field.player.laps === 0 && field.player.s > 4000 && field.player.crossedStart && st.stops === 0 && st.phase === 'pista') st.wanted = true;
      phases.add(st.phase);
      if (st.phase === 'pista' && st.stops === 0) { worn = field.service!.wear(field.player); fuel = st.fuel; }
      if (field.inPits(field.player)) {
        fastest = Math.max(fastest, car.speed);
        expect(field.playerHeld).toBe(true);
      }
      if (st.phase === 'box') stood += 0.016;
      return st.stops === 1 && st.phase === 'pista' && field.player.s > 300;
    });
    expect([...phases]).toEqual(['pista', 'corsia', 'box']);
    // three laps, a set for 62% of them: a lap is a little more than half of it
    expect(worn).toBeGreaterThan(0.35);
    expect(worn).toBeLessThan(0.75);
    expect(fuel).toBeGreaterThan(2.2);
    expect(fuel).toBeLessThan(2.8);
    expect(fastest).toBeLessThan(PIT_SPEED + 6);
    expect(stood).toBeGreaterThan(4);
    expect(field.service!.wear(field.player)).toBeLessThan(0.1);
    // the lap ended in the lane, and the car is the player's again
    expect(field.player.laps).toBe(1);
    expect(field.playerHeld).toBe(false);
  });

  it('without fuel the car crawls, and a new race puts everything back', () => {
    const { field, car, sim, entry } = race({ service: { ...WEAR, fuel: 'mezza' } });
    const me = field.player, st = me.service!;
    expect(st.fuel).toBeCloseTo(1.8);
    st.fuel = 1e-6;
    car.setSpeed(40);
    field.service!.tick(me, 0.016);
    expect(st.fuel).toBe(0);
    expect(car.power).toBeLessThan(0.2);
    field.service!.knock(me, 30);
    expect(st.damage).toBeGreaterThan(0.9);
    expect(car.p.dragCoef).toBeGreaterThan(entry.params.dragCoef * 1.2);
    expect(car.bent).not.toBe(0);
    const again = freshField(field, { car, sim });
    expect(again.player.service).toMatchObject({ damage: 0, stops: 0 });
    expect(car.power).toBe(1);
    expect(car.bent).toBe(0);
    expect(car.p.dragCoef).toBe(entry.params.dragCoef);
  });

  it('a brush of the wheels is not damage, and where the race has none nothing is', () => {
    const { field } = race({ service: WEAR });
    field.service!.knock(field.player, 1.5);
    expect(field.player.service!.damage).toBe(0);
    const calm = race({ service: { ...WEAR, damage: false } }).field;
    calm.service!.knock(calm.player, 30);
    expect(calm.player.service!.damage).toBe(0);
  });
});

describe('when a stop is worth it', () => {
  /** the player at the end of lap `done + 1` on tyres worn by `perLap` a lap, at 60 m/s */
  const at = (laps: number, done: number, perLap: number, k = 1) => {
    const { field, car } = race({ service: { ...WEAR, damage: false } }, { laps }), me = field.player, st = me.service!;
    Object.assign(me, { crossedStart: true, laps: done, s: monza.length - 1 });
    Object.assign(st, { setLaps: done, metres: 6000, time: 100, fuel: 99 });
    for (const w of car.wheels) w.wear = perLap * (done + 1);
    return field.service!.reasonToStop(me, k);
  };

  it('tyres: once, about half way of a race of seven laps; not when the tyres last, not in a race too short to win it back', () => {
    expect([0, 1, 2, 3].map((n) => at(7, n, 0.23))).toEqual([null, null, null, 'gomme']);
    expect([0, 1, 2, 3, 4, 5].map((n) => at(7, n, 0.1))).toEqual(Array(6).fill(null));
    expect([0, 1, 2].map((n) => at(4, n, 0.3))).toEqual([null, null, null]);
    // tyres destroyed: even with little left
    expect(at(4, 1, 0.55)).toBe('gomme');
    expect(at(7, 6, 0.5)).toBeNull();
  });

  it('a stop costs what the lane, the work and the lap out of it take: about 24 s for an F40 at Monza', () => {
    const { field } = race({ service: { ...WEAR, damage: false } }, { laps: 7 }), me = field.player;
    Object.assign(me, { crossedStart: true, laps: 2, s: 3000 });
    Object.assign(me.service!, { metres: 4170, time: 100 });
    expect(field.service!.stopLoss(me)).toBeGreaterThan(22);
    expect(field.service!.stopLoss(me)).toBeLessThan(27);
  });
});

describe('asking for a stop', () => {
  it('can be done until the entry of the last lap but one, and never in a race of one lap', () => {
    const { field } = race({ service: WEAR }), me = field.player, service = field.service!;
    expect(service.canStop(me)).toBe(true); // on the grid, past the entry: the one ahead is the first lap's
    me.crossedStart = true;
    me.s = 100;
    me.laps = 1;
    expect(service.canStop(me)).toBe(true);
    me.s = service.lane!.entry + 60;
    expect(service.canStop(me)).toBe(false);
    me.laps = 2;
    me.s = 100;
    expect(service.canStop(me)).toBe(false);
    const short = race({ service: { ...WEAR, wear: false } }, { laps: 1 }).field;
    expect(short.service!.canStop(short.player)).toBe(false);
  });

  it('on the last lap a request is dropped: the race ends on the track', () => {
    const { field } = race({ service: WEAR }), me = field.player;
    me.laps = 2;
    me.service!.wanted = true;
    field.service!.lap(me);
    expect(me.service!.wanted).toBe(false);
  });

  it('steering onto the lane is a request too, from where the car is; at racing speed, or on the road, it is not', () => {
    const at = (speed: number, beyond: number) => {
      const { field, car } = race({ service: WEAR }), me = field.player, service = field.service!, lane = service.lane!;
      const i = monza.indexAtS(lane.entry + 20), smp = monza.samples[i], lat = lane.side * (smp.hw + beyond);
      car.reset(smp.x + smp.nx * lat, smp.z + smp.nz * lat, monza.headingAt(i));
      car.setSpeed(speed);
      Object.assign(me, { crossedStart: true, hint: i, s: smp.s, lateral: lat });
      const before = [car.x, car.z], held = service.carry(me, 0, 0.001);
      return { held, moved: Math.hypot(car.x - before[0], car.z - before[1]) };
    };
    const turned = at(25, 1);
    expect(turned.held).toBe(true);
    expect(turned.moved).toBeLessThan(0.3);
    expect(at(70, 1).held).toBe(false);
    expect(at(25, -3).held).toBe(false);
  });

  it('a stop with damage alone repairs the car', () => {
    const r = race({ service: { ...WEAR, wear: false } }, { laps: 2, opponents: 0 }), st = r.field.player.service!;
    r.run(20);
    r.field.service!.knock(r.field.player, 18);
    expect(st.damage).toBeGreaterThan(0.4);
    st.wanted = true;
    r.run(300, () => st.stops === 1);
    expect(st).toMatchObject({ stops: 1, damage: 0 });
    expect(r.car.power).toBe(1);
  });
});

describe('a rolling start', () => {
  it('everybody comes to the line moving, in the order of the grid, and the player has the car from the go', () => {
    const r = race({ rolling: true }, { opponents: 5 });
    const order = r.field.standings().map((x) => x.name);
    expect(r.field.playerHeld || !r.field.started).toBe(true);
    r.run(10, () => r.field.started);
    for (const x of r.field.racers) expect(x.car.speed, x.name).toBeGreaterThan(15);
    expect(r.field.standings().map((x) => x.name)).toEqual(order);
    expect(r.field.racers.some((x) => x.crossedStart)).toBe(false);
    r.run(0.1);
    expect(r.field.playerHeld).toBe(false);
  });
});

describe('flags', () => {
  it('yellow before a car that stands on the road, blue for the one about to be lapped', () => {
    const { field } = race({ characters: true });
    const [me, a, b] = field.racers;
    me.crossedStart = a.crossedStart = b.crossedStart = true;
    me.s = 1000; a.s = 1200; b.s = 3000;
    expect(field.yellowFor(me)).toBe(false);
    a.halted = 2;
    expect(field.yellowFor(me)).toBe(true);
    expect(field.yellowFor(b)).toBe(false);
    a.halted = 0;
    a.s = 980;
    expect(field.blueFor(me)).toBeNull();
    a.laps = 1;
    expect(field.blueFor(me)).toBe(a);
  });
});

describe('a qualifying', () => {
  it('the grid is by time: a fast lap is pole, a slow one or none is last, and the race starts on it', () => {
    const { field, car, sim } = race({}, { opponents: 5 });
    const { order, times } = qualify(field, 60, () => 0.5);
    expect(order[0]).toBe(0);
    // the rivals' laps are laps of that car there, the better driver ahead
    for (const t of times.slice(1)) { expect(t).toBeGreaterThan(85); expect(t).toBeLessThan(200); }
    expect(order.slice(1)).toEqual([1, 2, 3, 4, 5]);
    expect(qualify(field, null).order.at(-1)).toBe(0);
    const f = freshField(field, { car, sim }, order);
    expect(f.standings()[0]).toBe(f.player);
    expect(freshField(f, { car, sim }).standings()[0].name).toBe('TU');
  });
});
