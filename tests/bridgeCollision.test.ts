import { describe, expect, it } from 'vitest';
import { Car, type CarInput } from '../src/physics/car';
import { Sim } from '../src/sim';
import { Track, type TrackData } from '../src/track/track';
import { CAR_HEIGHT, DECK_DEPTH } from '../src/track/bridges';
import { TRACKS } from '../src/tracks';
import { CARS, carById } from '../src/realCars/catalogue';
import { measuresOf } from '../src/realCars/pack';
import { AI_TICK_STEPS, Autopilot } from '../src/ai/autopilot';
import { aiLap } from '../src/lapSim';
import { collideCars } from '../src/opponents';

const DT = 1 / 1000;
const idle: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
const suzuka = new Track(TRACKS.find((t) => t.key === 'suzuka')!.data);

/** a car standing on part `i` of the lap, `lat` metres left of the centreline, turned `turn` radians to the left of the road */
function put(track: Track, i: number, lat = 0, turn = 0, id = 'mini-cooper-s'): { car: Car; sim: Sim } {
  const car = new Car(carById(id).params);
  const sim = new Sim(car, track);
  const s = track.samples[i];
  sim.seedGround(i);
  car.reset(s.x + s.nx * lat, s.z + s.nz * lat, track.headingAt(i) + turn);
  return { car, sim };
}

/** how far the car's body reaches from its centre (m) */
const halfWidth = (car: Car) => car.p.trackWidth / 2 + 0.15;

function suite(name: string, track: Track): void {
  describe(`bridge of ${name}`, () => {
    const S = track.samples, n = S.length;
    const br = track.bridges[0];
    const c = br.span.over;
    const at = (k: number) => (((br.span.first + k) % n) + n) % n;

    it('is one bridge, with room for a car under it', () => {
      expect(track.bridges.length).toBe(1);
      expect(br.openLast - br.openFirst).toBeGreaterThan(4);
      expect(S[c.upper].y - DECK_DEPTH - S[c.lower].y).toBeGreaterThan(CAR_HEIGHT + 0.5);
    });

    for (const side of [1, -1]) {
      it(`a car sliding off the deck to the ${side > 0 ? 'left' : 'right'} is held by the parapet and does not fall`, () => {
        // on the deck, 25 m before the crossing, turned 25 degrees towards the edge at 108 km/h
        const { car, sim } = put(track, at(br.openFirst + 1), 0, (25 * Math.PI) / 180 * side);
        car.setSpeed(30);
        car.gear = 3;
        let hint = c.upper, worst = 0, lowest = Infinity;
        for (let t = 0; t < 4000; t++) {
          sim.step(DT, idle);
          const q = track.closest(car.x, car.z, hint, 8);
          hint = q.index;
          if (br.span.first <= q.index && q.index < br.span.first + br.span.count) {
            worst = Math.max(worst, Math.abs(q.lateral));
            for (const w of car.wheels) lowest = Math.min(lowest, w.ground - S[q.index].y);
          }
        }
        // the centre never got nearer the parapet than half a car, the wheels never left the deck
        expect(worst).toBeGreaterThan(track.pavedOffset(c.upper) - 2.5);
        expect(worst).toBeLessThan(track.pavedOffset(c.upper) - halfWidth(car) + 0.15);
        expect(lowest).toBeGreaterThan(-0.3);
        expect(sim.hits).toBeGreaterThanOrEqual(1);
        // and it went on along the road, not to a halt against the wall
        expect(car.finite).toBe(true);
        expect((((hint - c.upper) % n) + n) % n).toBeLessThan(n / 2);
      });
    }

    it('a car driven straight at the parapet stops against it, on the deck', () => {
      const { car, sim } = put(track, c.upper, 0, Math.PI / 2);
      car.setSpeed(15);
      // the hardest contact: a car left in gear can roll back and touch again, gently
      let hardest = 0;
      for (let t = 0; t < 3000; t++) { sim.step(DT, idle); hardest = Math.max(hardest, sim.lastImpact); }
      const q = track.closest(car.x, car.z, c.upper, 8);
      expect(Math.abs(q.lateral)).toBeLessThan(track.pavedOffset(q.index));
      for (const w of car.wheels) expect(Math.abs(w.ground - S[q.index].y)).toBeLessThan(0.4);
      expect(hardest).toBeGreaterThan(8);
    });

    it('a car that spins on the way to the bridge stays on the road: the rails start before the deck', () => {
      // on the approach, sideways at 90 km/h
      const { car, sim } = put(track, (br.railFirst + 4) % n, 0, Math.PI / 2);
      car.setVelocityWorld(S[br.railFirst].tx * 25, S[br.railFirst].tz * 25);
      car.yawRate = 2;
      let hint = br.railFirst, worst = 0;
      for (let t = 0; t < 5000; t++) {
        sim.step(DT, idle);
        const q = track.closest(car.x, car.z, hint, 8);
        hint = q.index;
        const k = (((q.index - br.railFirst) % n) + n) % n;
        if (k > 0 && k < br.railCount - 1) {
          worst = Math.max(worst, Math.abs(q.lateral));
          for (const w of car.wheels) expect(w.ground - S[q.index].y).toBeGreaterThan(-0.5);
        }
      }
      expect(worst).toBeLessThan(track.pavedOffset(c.upper));
    });

    it('a car on the road below passes under the deck without touching anything', () => {
      // the AI drives it from a standstill 200 m before
      const start = (((c.lower - 100) % n) + n) % n;
      const { car, sim } = put(track, start);
      const ai = new Autopilot(track);
      let hint = start, ctl = ai.drive(car, hint, 0.016), under = false;
      for (let t = 0; t < 40000 && (((hint - start) % n) + n) % n < 160; t++) {
        if (t % AI_TICK_STEPS === 0) {
          hint = track.closest(car.x, car.z, hint).index;
          ctl = ai.drive(car, hint, 0.016);
        }
        sim.step(DT, ctl);
        expect(sim.scraping).toBe(false);
        if (Math.hypot(car.x - c.x, car.z - c.z) < 5) { // on the racing line, not on the centre line
          under = true;
          // on its own road, a deck's thickness and more under the other
          expect(Math.abs(car.bodyY - S[c.lower].y)).toBeLessThan(0.5);
        }
      }
      expect(under).toBe(true);
      expect(sim.hits).toBe(0);
    });

    it('heights: the same spot on the map is the deck for a car on the deck, the cutting for a car under it', () => {
      for (const lat of [-5, -2.5, 0, 2.5, 5]) {
        const up = S[c.upper], lo = S[c.lower];
        const x = up.x + up.nx * lat, z = up.z + up.nz * lat;
        expect(Math.abs(track.heightAt(x, z, [c.upper]) - up.y)).toBeLessThan(0.3);
        expect(Math.abs(track.heightAt(x, z, [c.lower]) - lo.y)).toBeLessThan(0.8);
        expect(Math.abs(track.terrainAt(x, z, [c.upper]).y - up.y)).toBeLessThan(0.3);
        // the landscape under the deck is the cutting
        expect(track.terrain.heightAt(x, z)).toBeLessThan(up.y - DECK_DEPTH - CAR_HEIGHT);
      }
      // a car that knows its height is not fooled by a hint left on the other road
      const up = S[c.upper];
      expect(Math.abs(track.heightAt(up.x, up.z, [c.upper], S[c.lower].y) - S[c.lower].y)).toBeLessThan(0.8);
      expect(Math.abs(track.heightAt(up.x, up.z, [c.upper], up.y) - up.y)).toBeLessThan(0.3);
      // the deck is asphalt from parapet to parapet; beside it there is air, and the ground is the cutting
      const edge = track.pavedOffset(c.upper);
      const on = track.terrainAt(up.x + up.nx * (edge - 0.3), up.z + up.nz * (edge - 0.3), [c.upper], up.y);
      expect(on.mu).toBe(1);
      expect(Math.abs(on.y - up.y)).toBeLessThan(0.3);
      for (const beside of [0.5, 2, 4]) {
        const x = up.x + up.nx * (edge + beside), z = up.z + up.nz * (edge + beside);
        expect(track.heightAt(x, z, [c.upper])).toBeLessThan(up.y - DECK_DEPTH - CAR_HEIGHT);
      }
    });

    it('back on track (R) is on the level the car was on', () => {
      // what the game does: the nearest point of the lap, looked for from where the car was
      for (const i of [c.upper, c.lower]) {
        const { car, sim } = put(track, i, 2);
        const back = track.indexAtS(track.closest(car.x, car.z, i).s);
        expect(Math.min((((back - i) % n) + n) % n, (((i - back) % n) + n) % n)).toBeLessThan(3);
        sim.seedGround(back);
        car.reset(S[back].x, S[back].z, track.headingAt(back));
        expect(Math.abs(car.bodyY - S[i].y)).toBeLessThan(0.4);
      }
    });

    it('two cars at the same spot on the map, one on each level, do not touch', () => {
      const a = put(track, c.upper).car, b = put(track, c.lower).car;
      b.x = a.x + 0.5;
      b.z = a.z;
      expect(collideCars([a, b])).toBe(0);
      const d = put(track, c.upper).car;
      d.x = a.x + 0.5;
      expect(collideCars([a, d])).toBeGreaterThan(0);
    });

    it('a car under the deck cannot come up through it where the bank meets it', () => {
      // under the deck, along the upper road towards its end and up the bank: slowly, then at 90 km/h
      for (const speed of [0, 25]) {
        const { car, sim } = put(track, c.lower);
        const up = S[c.upper];
        car.reset(up.x, up.z, track.headingAt(c.upper));
        expect(Math.abs(car.bodyY - S[c.lower].y)).toBeLessThan(0.5);
        car.setSpeed(speed);
        let top = -Infinity, hint = c.upper;
        for (let t = 0; t < 8000; t++) {
          sim.step(DT, { ...idle, throttle: 1 });
          const q = track.closest(car.x, car.z, hint, 8);
          hint = q.index;
          const k = (((q.index - br.span.first) % n) + n) % n;
          if (k < br.span.count && Math.abs(q.lateral) < track.pavedOffset(q.index)) {
            for (const w of car.wheels) top = Math.max(top, w.ground - S[q.index].y);
          }
        }
        // never nearer the asphalt of the deck than a car under it can be
        expect(top).toBeLessThan(-(DECK_DEPTH + CAR_HEIGHT) + 0.5);
        if (speed > 0) expect(sim.hits).toBeGreaterThan(0);
      }
    });

    it('the rails keep out a car that comes at the road from beside them', () => {
      const i = (br.railFirst + 6) % n;
      const off = track.pavedOffset(i);
      for (const side of [1, -1]) {
        // on the verge, 6 m beyond the rail, driving at it
        const { car, sim } = put(track, i, (off + 6) * side, (-Math.PI / 2) * side);
        car.setSpeed(12);
        let nearest = Infinity;
        for (let t = 0; t < 3000; t++) {
          sim.step(DT, idle);
          nearest = Math.min(nearest, Math.abs(track.closest(car.x, car.z, i, 8).lateral));
        }
        expect(nearest).toBeGreaterThan(off);
        expect(sim.hits).toBe(1);
      }
    });

    it('a pier stops a car driven at it under the bridge, and does not exist for a car on the deck', () => {
      expect(br.piers.length).toBeGreaterThan(0);
      for (const pier of br.piers) {
        // from the road below, at the point of it nearest the pier, straight at the pier
        let from = c.lower;
        for (let k = c.lower - 40; k <= c.lower + 40; k++) {
          const j = ((k % n) + n) % n;
          if (Math.hypot(S[j].x - pier.x, S[j].z - pier.z) < Math.hypot(S[from].x - pier.x, S[from].z - pier.z)) from = j;
        }
        const { car, sim } = put(track, from);
        car.heading = Math.atan2(pier.x - car.x, pier.z - car.z);
        car.setSpeed(14);
        let deepest = 0;
        for (let t = 0; t < 3000; t++) {
          sim.step(DT, idle);
          // how far the column is into the body (a box: nose and tail 0.8 m past the axles)
          const sh = Math.sin(car.heading), ch = Math.cos(car.heading);
          const dx = pier.x - car.x, dz = pier.z - car.z;
          const f = dx * sh + dz * ch, l = dx * ch - dz * sh;
          const gap = Math.hypot(f - Math.max(-car.p.b - 0.8, Math.min(car.p.a + 0.8, f)), l - Math.max(-halfWidth(car), Math.min(halfWidth(car), l)));
          deepest = Math.max(deepest, pier.r - gap);
          // under the deck all the while
          expect(car.bodyY).toBeLessThan(pier.top - CAR_HEIGHT);
        }
        // it hit the column (or the bank behind it) and never went through
        expect(deepest).toBeLessThan(0.03);
        expect(sim.hits).toBe(1);
        expect(car.speed).toBeLessThan(13);
      }
      const pier = br.piers[0];
      const above = put(track, c.upper);
      above.car.x = pier.x;
      above.car.z = pier.z;
      above.sim.step(DT, idle);
      expect(above.sim.scraping).toBe(false);
    });
  });
}

suite('Suzuka', suzuka);

/** a figure of eight drawn as the editor stores it: one loop climbs over the other */
const EIGHT: TrackData = {
  name: 'Otto',
  width: 11,
  scenery: 'anello',
  points: [
    { x: 0, z: 0, y: 0 }, { x: 120, z: 90, y: 0 }, { x: 260, z: 120, y: 0 }, { x: 340, z: 0, y: 0 }, { x: 260, z: -120, y: 0 },
    { x: 120, z: -90, y: 3 }, { x: 0, z: 0, y: 8 }, { x: -120, z: 90, y: 3 }, { x: -260, z: 120, y: 0 }, { x: -340, z: 0, y: 0 },
    { x: -260, z: -120, y: 0 }, { x: -120, z: -90, y: 0 },
  ],
};
suite('a drawn figure of eight', new Track(EIGHT));

describe('tracks that cross themselves', () => {
  it('a flat crossing is no bridge: nothing to run into', () => {
    const flat = new Track({ ...EIGHT, points: EIGHT.points.map((p) => ({ x: p.x, z: p.z })) });
    expect(flat.bridges.length).toBe(0);
    const { car, sim } = put(flat, 0);
    car.setSpeed(30);
    for (let t = 0; t < 2000; t++) sim.step(DT, idle);
    expect(sim.hits).toBe(0);
  });

  it('a street circuit has no bridges: its barriers line both roads', () => {
    expect(new Track({ ...EIGHT, walls: true }).bridges.length).toBe(0);
  });

  it('of the circuits of the game, only Suzuka has one', () => {
    for (const e of TRACKS) expect(new Track(e.data).bridges.length, e.key).toBe(e.key === 'suzuka' ? 1 : 0);
  });
});

describe('AI laps of Suzuka with the bridge in the physics', () => {
  it('stay clean and take the time they took: the line does not touch the parapets', () => {
    for (const id of ['mini-cooper-s', 'ferrari-f40', CARS[CARS.length - 1].id]) {
      const car = carById(id);
      const l = aiLap(car.params, suzuka);
      const ref = measuresOf(id)!.laps.suzuka;
      expect(l.wallHits, id).toBe(0);
      expect(l.clean, id).toBe(ref.clean);
      expect(+l.lap.toFixed(2), id).toBe(ref.lap);
    }
  }, 120_000);
});
