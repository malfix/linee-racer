import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Car } from '../src/physics/car';
import { CARS } from '../src/realCars/catalogue';
import { loadSense, nextSense, saveSense, type SteerSense } from '../src/steerSense';
import { DRAG, reachOf, steerAt, TILT, TouchSteer, travelFor, travelOf } from '../src/touchSteer';
import { handLap, newThumb, newTilt, oldThumb, oldTilt, straight, travelToGrip, type Device } from './helpers/thumb';
import { Track } from '../src/track/track';
import { TRACKS } from '../src/tracks';

const FRAME = 1 / 60;
const paramsOf = (id: string) => CARS.find((c) => c.id === id)!.params;
const IDS = ['fiat-500', 'vw-golf-gti-mk1', 'ferrari-f40', 'porsche-911-gt3-rs', 'ferrari-f2004'];
const carAt = (kmh: number, id = 'ferrari-f40') => {
  const car = new Car(paramsOf(id));
  car.setSpeed(kmh / 3.6);
  return car;
};
/** a car sliding to the left of its nose by `deg` */
const sliding = (kmh: number, deg: number) => {
  const car = carAt(kmh);
  car.setVelocityWorld(Math.sin((deg * Math.PI) / 180) * (kmh / 3.6), Math.cos((deg * Math.PI) / 180) * (kmh / 3.6));
  return car;
};
/** hold the thumb (px, + = right) for some frames, with the assist or without */
const hold = (t: TouchSteer, car: Car, px: number, frames = 30, assist = false) => {
  let s = 0;
  for (let i = 0; i < frames; i++) {
    t.move(px);
    s = t.frame(FRAME, car);
    if (assist) t.limit((s = car.assistSteer(s)));
  }
  return s;
};
const thumb = (sense: SteerSense = 'media') => {
  const t = new TouchSteer();
  t.sense = sense;
  t.down();
  return t;
};

describe('from the travel to the steering', () => {
  it.each(IDS)('%s: more travel is more steering, the same to the two sides, at any speed', (id) => {
    for (const kmh of [0, 20, 50, 100, 200, 300]) for (const base of [DRAG, TILT]) {
      const r = reachOf(carAt(kmh, id));
      let last = 0;
      for (let x = 0; x <= base.full + 5; x += 0.5) {
        const s = steerAt(x, base, r);
        expect(s).toBeGreaterThanOrEqual(last);
        expect(steerAt(-x, base, r)).toBeCloseTo(-s, 12);
        last = s;
      }
      expect(last).toBeCloseTo(1, 9); // the full lock is always there
    }
  });

  it('the inverse is the inverse', () => {
    const r = reachOf(carAt(150));
    for (const s of [-1, -0.4, -0.1, 0.02, 0.2, 0.7, 1]) expect(steerAt(travelFor(s, DRAG, r), DRAG, r)).toBeCloseTo(s, 4);
    expect(travelFor(0, TILT, r)).toBe(0);
  });

  it('at parking speed and in a hairpin the useful travel has the whole lock', () => {
    for (const id of IDS) expect(steerAt(DRAG.useful, DRAG, reachOf(carAt(20, id))), id).toBeCloseTo(1, 6);
  });

  it('at speed the same travel asks for the same share of the grip, not of the lock', () => {
    for (const id of IDS) for (const kmh of id === 'fiat-500' ? [50, 100] : [60, 100, 150]) {
      const half = travelToGrip(paramsOf(id), kmh, newThumb(), 0.5);
      expect(half, `${id} at ${kmh}`).toBeGreaterThan(0.45 * DRAG.hold);
      expect(half, `${id} at ${kmh}`).toBeLessThan(0.65 * DRAG.hold);
    }
    // it was 11 px at 200 km/h, less than 2 mm
    expect(travelToGrip(paramsOf('ferrari-f40'), 200, oldThumb(), 0.5)).toBeLessThan(12);
    expect(travelToGrip(paramsOf('ferrari-f40'), 200, newThumb(), 0.5)).toBeGreaterThan(30);
  });

  it('the front tyres can be asked for all they have, whatever the assist lets through', () => {
    for (const kmh of [80, 150, 250]) {
      const car = carAt(kmh);
      expect(steerAt(DRAG.useful, DRAG, reachOf(car))).toBeGreaterThan(car.assistSteer(1));
    }
  });

  it('gentle in the centre: a trembling thumb is less than 2% of the lock', () => {
    for (const kmh of [30, 100, 250]) expect(steerAt(2, DRAG, reachOf(carAt(kmh)))).toBeLessThan(0.02);
    expect(steerAt(0.9, TILT, reachOf(carAt(100)))).toBe(0);
  });

  it('at walking pace, with the whole lock within the travel, the centre is softer still', () => {
    for (const id of IDS) for (const kmh of [0, 10, 20]) {
      const r = reachOf(carAt(kmh, id));
      expect(steerAt(10, DRAG, r), `${id} at ${kmh}`).toBeLessThan(0.055);
      expect(steerAt(40, DRAG, r), `${id} at ${kmh}`).toBeLessThan(0.36);
    }
  });

  it('SENSIBILITÀ STERZO scales the travel, and ALTA is still calmer than it used to be', () => {
    const at200 = (sense: SteerSense) => travelToGrip(paramsOf('ferrari-f40'), 200, newThumb(sense), 0.5);
    expect(at200('bassa')).toBeGreaterThan(at200('media'));
    expect(at200('media')).toBeGreaterThan(at200('alta'));
    expect(at200('alta')).toBeGreaterThan(1.5 * travelToGrip(paramsOf('ferrari-f40'), 200, oldThumb(), 0.5));
    expect(travelOf(TILT, 'alta').hold).toBeLessThan(TILT.hold);
  });
});

describe('the steering frame by frame', () => {
  it('answers within 60 ms, and nothing moves faster than the hands of a driver', () => {
    const t = thumb(), car = carAt(150);
    const end = steerAt(-40, DRAG, reachOf(car));
    t.move(40);
    let frames = 0;
    while (Math.abs(t.steer) < 0.9 * Math.abs(end)) { t.frame(FRAME, car); frames++; }
    expect(frames * FRAME).toBeLessThan(0.06);
    const p = thumb(), slow = carAt(10);
    p.move(-200);
    expect(Math.abs(p.frame(FRAME, slow))).toBeLessThan(0.2);
    frames = 1;
    while (p.steer < 0.95) { p.frame(FRAME, slow); frames++; }
    expect(frames * FRAME).toBeLessThan(0.25);
  });

  it('the thumb lifts: straight again in a moment, but not in one frame', () => {
    for (const kmh of [30, 200]) {
      const t = thumb(), car = carAt(kmh), held = Math.abs(hold(t, car, 60));
      t.up();
      expect(Math.abs(t.frame(FRAME, car))).toBeGreaterThan(0.5 * held);
      for (let i = 0; i < 7; i++) t.frame(FRAME, car);
      expect(Math.abs(t.steer)).toBeLessThan(0.1 * held);
      for (let i = 0; i < 30; i++) t.frame(FRAME, car);
      expect(t.steer).toBe(0);
    }
  });

  it('a thumb held still while the car brakes from 280 km/h to a walk: the steering opens out without a jump', () => {
    for (const px of [20, 60, 95]) {
      const t = thumb(), car = carAt(280);
      let last = hold(t, car, -px);
      for (let v = 280 / 3.6; v > 3; v -= 14 * FRAME) { // 1.4 g
        car.setSpeed(v);
        const s = t.frame(FRAME, car);
        expect(s).toBeGreaterThanOrEqual(last - 1e-3);
        expect(s - last).toBeLessThan(0.06);
        last = s;
      }
    }
  });

  it('where the thumb landed is straight ahead, however far it has been: it never steers the other way on its way back', () => {
    for (const sense of ['bassa', 'media', 'alta'] as const) for (const kmh of [20, 120, 200]) for (const far of [90, 110, 150, 250]) {
      const t = thumb(sense), car = carAt(kmh);
      hold(t, car, far, 24, true);
      for (let px = far; px > 0; px -= 15) expect(hold(t, car, px, 1, true)).toBeLessThan(0);
      expect(Math.abs(hold(t, car, 0, 12, true)), `${sense}, ${far} px at ${kmh} km/h`).toBeLessThan(0.002);
    }
  });

  it('an overshoot taken back leaves the car as straight as it did with the old steering', () => {
    /** lateral acceleration to the left (g) after 0.4 s at `px` to the right and half a second back where the thumb landed */
    const after = (make: () => Device, id: string, kmh: number, px: number) => {
      const car = carAt(kmh, id), d = make();
      while (car.gear < car.p.gears.length && car.wheelRpm() > car.p.shiftUpRpm) car.gear++;
      for (let i = 0; i < 66; i++) {
        const steer = car.assistSteer(d.frame(px * Math.max(0, Math.min(1, (i + 1) / 6, (35 - i) / 6)), car));
        d.limit(steer);
        for (let k = 0; k < 16; k++) car.step(FRAME / 16, { throttle: 0.3, brake: 0, steer, handbrake: 0 });
      }
      return (car.yawRate * car.vx) / 9.81;
    };
    for (const [id, kmh] of [['ferrari-f40', 120], ['ferrari-f40', 200], ['vw-golf-gti-mk1', 120]] as const) for (const sense of ['media', 'alta'] as const) for (const px of [110, 130, 150])
      expect(after(() => newThumb(sense), id, kmh, px), `${id} at ${kmh}, ${sense}, ${px} px`).toBeLessThan(after(oldThumb, id, kmh, px) + 0.1);
  });

  it('nothing piles up behind the assist or past the end of the travel: back in the useful travel the steering is there at once', () => {
    for (const assist of [true, false]) for (const px of [80, 50, 20]) {
      const t = thumb(), car = carAt(150);
      hold(t, car, 400, 30, assist);
      const steady = hold(thumb(), car, px, 30, assist);
      // (with no assist it comes back from the whole lock, at the speed of the hands)
      expect(Math.abs(hold(t, car, px, assist ? 4 : 9, assist) - steady), `assist ${assist}, ${px} px`).toBeLessThan(0.1 * Math.abs(steady) + 0.005);
    }
  });

  it('in a slide the countersteer is all there, and nearer than the end of the travel', () => {
    for (const kmh of [90, 150]) {
      const car = sliding(kmh, 20), going = Math.atan2(car.vy, car.vx) / car.p.maxSteer;
      expect(going).toBeGreaterThan(0.6); // the car goes to the left of its nose
      const wheelsThere = travelFor(going, DRAG, reachOf(car, 1));
      expect(wheelsThere).toBeLessThanOrEqual(DRAG.useful);
      expect(hold(thumb(), car, -DRAG.full, 30, true)).toBeCloseTo(car.assistSteer(1), 6);
      expect(hold(thumb(), car, -DRAG.full, 30)).toBeCloseTo(1, 3);
      // the other side is as it would be with no slide
      expect(reachOf(car, -1).bend).toBeLessThan(0.3);
    }
  });

  it('it steers nothing by itself: with the thumb at the centre the wheels are straight, slide or no slide', () => {
    for (const car of [carAt(200), sliding(120, 20)]) expect(hold(thumb(), car, 0)).toBe(0);
  });

  it('the ring is under the thumb, and stays behind when the tyres have no more', () => {
    const t = thumb(), car = carAt(200);
    hold(t, car, 30, 30, true);
    expect(t.ring).toBeCloseTo(30, 0);
    for (const px of [104, 180]) {
      hold(t, car, px, 30, true);
      expect(t.ring).toBeGreaterThan(80);
      expect(t.ring).toBeLessThan(97);
    }
  });

  it('tilt: the noise of the sensor stays out, a turn of the phone goes through', () => {
    const t = new TouchSteer(), car = carAt(200);
    const jitter = [0.4, -0.5, 0.3, -0.2, 0.5, -0.4, 0.1];
    const out: number[] = [];
    for (let i = 0; i < 140; i++) { t.tilt(9 + jitter[i % 7]); out.push(t.frame(FRAME, car)); }
    const raw = jitter.map((n) => steerAt(9 + n, TILT, reachOf(car)));
    const spread = (a: number[]) => Math.max(...a) - Math.min(...a);
    expect(spread(out.slice(70))).toBeLessThan(0.35 * spread(raw));
    t.tilt(-20);
    let frames = 0;
    const end = steerAt(-20, TILT, reachOf(car));
    while (t.steer > 0.8 * end) { t.frame(FRAME, car); frames++; }
    expect(frames * FRAME).toBeLessThan(0.1);
    // a new zero starts clean
    t.tilt(null);
    t.tilt(0);
    for (let i = 0; i < 20; i++) t.frame(FRAME, car);
    expect(t.steer).toBe(0);
  });

  it('a page left with the finger down lets go of everything', () => {
    const t = thumb();
    hold(t, carAt(100), 60);
    t.reset();
    expect(t.frame(FRAME, carAt(100))).toBe(0);
  });
});

describe('SENSIBILITÀ STERZO', () => {
  it('is kept, and anything else is MEDIA', () => {
    const m = new Map<string, string>();
    const store = { length: 0, key: () => null, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
    expect(loadSense(store)).toBe('media');
    saveSense('alta', store);
    expect(loadSense(store)).toBe('alta');
    m.set('linee-racer:sterzo-touch', 'boh');
    expect(loadSense(store)).toBe('media');
    expect(loadSense(null)).toBe('media');
    expect([nextSense('media'), nextSense('alta'), nextSense('bassa', -1)]).toEqual(['alta', 'bassa', 'alta']);
  });
});

describe('through the input of the game', () => {
  let InputClass: typeof import('../src/input').Input;
  beforeAll(async () => {
    vi.stubGlobal('addEventListener', () => {});
    if (typeof navigator === 'undefined') vi.stubGlobal('navigator', {});
    InputClass = (await import('../src/input')).Input;
  });

  it('a frame moves the steering on once, and the assist tells it what went through', () => {
    const car = carAt(200), t = thumb(), input = new InputClass();
    const limit = vi.fn((a: number) => t.limit(a));
    input.touch = { throttle: 0, brake: 0, steer: 0, handbrake: 0, frame(dt) { this.steer = t.frame(dt, car); }, limit };
    t.move(-150);
    let applied = 0;
    for (let i = 0; i < 20; i++) {
      const drv = input.read(FRAME);
      expect(drv.source).toBe('touch');
      applied = car.assistSteer(drv.steer);
      input.limitSteer(applied);
    }
    expect(limit).toHaveBeenCalledTimes(20);
    expect(applied).toBeCloseTo(car.assistSteer(1), 6);
    expect(t.steer).toBe(applied);
    // the finger lifts: the keyboard has nothing left over from it
    t.up();
    for (let i = 0; i < 40; i++) input.limitSteer(car.assistSteer(input.read(FRAME).steer));
    expect(input.read(FRAME).steer).toBe(0);
  });
});

describe('a person with a thumb', () => {
  const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
  /** how far from the middle of its lane the car is on a straight (m rms), over three people */
  const lane = (id: string, kmh: number, make: () => Device) => mean([1, 2, 3].map((seed) => straight(paramsOf(id), kmh, make(), { seed, seconds: 15 }).rms));

  it.each([['vw-golf-gti-mk1', 150], ['ferrari-f40', 200], ['ferrari-f40', 300], ['porsche-911-gt3-rs', 200], ['ferrari-f2004', 300]] as const)('%s at %i km/h stays in its lane, by drag and by tilt; with the old steering it did not', (id, kmh) => {
    const now = lane(id, kmh, newThumb), before = lane(id, kmh, oldThumb), tilt = lane(id, kmh, newTilt), tiltBefore = lane(id, kmh, oldTilt);
    console.log(`${id} at ${kmh}: ${before.toFixed(2)} -> ${now.toFixed(2)} m from the lane by drag, ${tiltBefore.toFixed(2)} -> ${tilt.toFixed(2)} by tilt`);
    expect(now).toBeLessThan(0.33);
    expect(tilt).toBeLessThan(0.25);
    expect(now).toBeLessThan(0.55 * before);
    expect(tilt).toBeLessThan(0.55 * tiltBefore);
  });

  it('through the first bends of Monza the car is as near its line as before, and calmer', () => {
    const track = new Track(TRACKS.find((t) => t.key === 'monza')!.data);
    const drive = (make: () => Device) => [1, 2].map((seed) => handLap(paramsOf('vw-golf-gti-mk1'), track, make(), { seed, metres: 2600 }));
    const now = drive(newThumb), before = drive(oldThumb);
    for (const l of now) expect(l).toMatchObject({ spins: 0, off: 0 });
    expect(mean(now.map((l) => l.rms))).toBeLessThan(mean(before.map((l) => l.rms)) + 0.05);
    expect(mean(now.map((l) => l.jolt))).toBeLessThan(0.75 * mean(before.map((l) => l.jolt)));
  });
});
