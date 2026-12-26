import { describe, expect, it } from 'vitest';
import { Car, type CarInput } from '../src/physics/car';
import { Sim } from '../src/sim';
import { Track } from '../src/track/track';
import { CARS } from '../src/realCars/catalogue';
import { RaceField, type Difficulty } from '../src/opponents';
import { AI_TICK_STEPS, Autopilot } from '../src/ai/autopilot';
import { driverById } from '../src/drivers';
import { TRACKS } from '../src/tracks';

const DT = 1 / 1000;
const ON_GRID: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 1 };
const trackOf = (key: string) => new Track(TRACKS.find((t) => t.key === key)!.data);
const carOf = (id: string) => CARS.find((c) => c.id === id)!;
/** slip of the rear tyres, 1 = the one of peak grip */
const rearSlip = (car: Car) => (car.tel.alphaR * car.p.rearStiffness) / car.alphaPeak;

function fieldOf(track: Track, id: string, level: Difficulty, drivers: string[], laps = 1): RaceField {
  const entry = carOf(id), car = new Car(entry.params);
  return new RaceField(track, { car, sim: new Sim(car, track), entry }, drivers.length, laps, drivers.map(driverById), level);
}

describe('a rival keeps a powerful car in hand', () => {
  // the way it is asked of a driver in traffic: the lane to be in moves across the road from one moment to the next.
  // The way back to the line was worked out as if the tyres had no limit: 3 m off it at 160 km/h asked for more than
  // twice their grip, the rear let go, and the car swung from side to side down the straight until it left the road
  it.each([
    ['shelby-cobra-427', 'spa', 1650],
    ['shelby-cobra-427', 'monza', 200],
    ['ferrari-250-gto', 'spa', 1650],
    ['dodge-viper-gts', 'spa', 1650],
  ])('%s at %s: a change of lane on a straight does not unsettle it', (id, key, from) => {
    const track = trackOf(key), car = new Car(carOf(id).params), sim = new Sim(car, track), ai = new Autopilot(track);
    const i0 = track.indexAtS(from), line = ai.line;
    const S = track.samples[i0];
    car.reset(S.x + S.nx * line.offset[i0], S.z + S.nz * line.offset[i0], track.headingAt(i0));
    car.setSpeed(42);
    let hint = i0, ctl = ON_GRID, slip = 0, crossings = 0, side = 0;
    for (let k = 0; k < 6000; k++) {
      if (k % AI_TICK_STEPS === 0) {
        const q = track.closest(car.x, car.z, hint);
        hint = q.index;
        // out to pass after a second, back a second and a half later
        ai.offset = k > 1000 && k < 2500 ? (line.offset[hint] > 0 ? -3.2 : 3.2) : 0;
        ctl = ai.drive(car, hint, 0.016);
        slip = Math.max(slip, Math.abs(rearSlip(car)));
        const off = q.lateral - line.offset[hint] - ai.offset;
        // how many times it swings past the lane it wants by more than half a metre once it is back
        if (k > 3500 && Math.abs(off) > 0.5 && Math.sign(off) !== side) { side = Math.sign(off); crossings++; }
      }
      sim.step(DT, ctl);
    }
    console.log(`${id} ${key}: rear slip ${slip.toFixed(2)} of the peak, ${crossings} swings`);
    expect(slip).toBeLessThan(1.3);
    expect(crossings).toBeLessThanOrEqual(1);
  });
});

describe('a rival that cannot get back on the road', () => {
  it('is put back like the player who presses R, when it has lost more time than that is worth', () => {
    const track = trackOf('suzuka');
    const field = fieldOf(track, 'shelby-cobra-427', 'difficile', ['gilleneuve', 'nauda']);
    const r = field.racers[1];
    const run = (seconds: number, until: () => boolean = () => false) => {
      const end = field.t + seconds;
      while (field.t < end && !until()) { field.player.sim.step(DT, ON_GRID); field.step(DT); }
    };
    run(4);
    // where the review found one: in the cutting beside the crossover, the road it is following on the deck above it
    const crossing = track.crossings[0];
    const at = (crossing.upper + 5) % track.samples.length, S = track.samples[at];
    r.sim.seedGround(crossing.lower);
    r.car.reset(S.x, S.z, track.headingAt(at));
    r.hint = at;
    r.s = r.lastS = r.furthest = S.s;
    r.crossedStart = true;
    r.car.wheels.forEach((w) => { w.temp = 91; });
    const t0 = field.t;
    // nothing for free: it has to try, and nobody sees it jump after a second
    run(10);
    expect(r.resets).toBe(0);
    expect(Math.abs(r.s - S.s)).toBeLessThan(20);
    run(20, () => r.resets > 0);
    expect(r.resets).toBe(1);
    expect(field.t - t0).toBeGreaterThan(12);
    // no ground gained, standing, on the road, the tyres as they were
    expect(r.s).toBeLessThanOrEqual(r.furthest + 3);
    expect(r.car.speed).toBeLessThan(1);
    expect(Math.abs(r.lateral)).toBeLessThan(0.5);
    run(15);
    expect(r.s - S.s).toBeGreaterThan(150);
    expect(r.resets).toBe(1);
  });

  it('drives on from there, whatever it was doing against the wall', () => {
    const track = trackOf('monaco');
    // half a second later each time: the rival is found pushing, or in the middle of backing away
    for (const late of [0.5, 1, 2.5]) {
      const field = fieldOf(track, 'shelby-cobra-427', 'difficile', ['nauda']);
      const r = field.racers[1], step = () => { field.player.sim.step(DT, ON_GRID); field.step(DT); };
      while (field.t < 0.5) step();
      const i = track.indexAtS(1000), S = track.samples[i], w = track.wallOffset(i) - 1.5;
      // held with its nose in the barrier
      const hold = () => {
        r.car.x = S.x + S.nx * w; r.car.z = S.z + S.nz * w; r.car.heading = track.headingAt(i) + 1.2;
        r.car.vx = Math.max(-0.3, Math.min(0.3, r.car.vx));
      };
      r.sim.seedGround(i);
      r.hint = i;
      hold();
      r.s = r.lastS = r.furthest = S.s;
      r.stranded = -late;
      while (r.resets === 0 && field.t < 30) { hold(); step(); }
      expect(r.resets).toBe(1);
      const x = r.car.x, z = r.car.z;
      let back = 0;
      for (const end = field.t + 3; field.t < end;) { step(); back = Math.min(back, (r.car.x - x) * S.tx + (r.car.z - z) * S.tz); }
      expect(back).toBeGreaterThan(-0.3);
      expect(r.car.vx).toBeGreaterThan(5);
    }
  });

  it('is never put down in front of a car that is coming, and nobody else is moved', () => {
    const track = trackOf('monza');
    const field = fieldOf(track, 'ferrari-f40', 'difficile', ['gilleneuve', 'nauda']);
    const [me, a, b] = field.racers;
    const step = () => { me.sim.step(DT, ON_GRID); field.step(DT); };
    while (field.t < 1) step();
    // one of them held where it is, off the road; the player standing on the road 8 m further back
    const i = track.indexAtS(1000), S = track.samples[i];
    const hold = () => { a.car.reset(S.x + S.nx * 14, S.z + S.nz * 14, track.headingAt(i)); a.hint = i; };
    hold();
    a.s = a.lastS = a.furthest = S.s;
    const back = track.indexAtS(992), P = track.samples[back];
    me.sim.seedGround(back);
    me.car.reset(P.x, P.z, track.headingAt(back));
    me.hint = back;
    const t0 = field.t;
    while (field.t < t0 + 20) { hold(); step(); }
    expect(a.resets).toBe(0);
    // the player has gone: now there is room
    me.car.reset(track.samples[0].x, track.samples[0].z, track.headingAt(0));
    me.hint = 0;
    while (field.t < t0 + 21 && a.resets === 0) step();
    expect(a.resets).toBe(1);
    expect(b.resets).toBe(0);
  });
});
