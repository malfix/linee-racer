import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { ARCADE, arcadeHandling, arcadeParams, arcadeTyres, makeArcade } from '../src/arcade';
import { aiLap } from '../src/lapSim';
import { sessionQuery } from '../src/menu/launch';
import { RaceField } from '../src/opponents';
import { Car, TYRES, gripInWet, type CarInput } from '../src/physics/car';
import { alphaPeakOf } from '../src/physics/tyre';
import { carById } from '../src/realCars/catalogue';
import { Sim } from '../src/sim';
import { arcadeSession, chooseStyle, keepStyle, lastStyle, styleAsked, styleOf, styled, withStyle } from '../src/style';
import { DRAG, TouchSteer } from '../src/touchSteer';
import { Track, TRACK_ANELLO } from '../src/track/track';
import { TRACKS } from '../src/tracks';
import { installPage } from './helpers/racePage';

/**
 * The arcade style (src/arcade.ts, src/style.ts): what makes a session arcade, what the arcade car is,
 * how its slide behaves, and that the simulation is the same with it in the game.
 * What a test cannot say is whether it is fun: that is for whoever drives it.
 */
const DT = 1 / 1000, DEG = 180 / Math.PI;
const trackOf = (key: string): Track => new Track(TRACKS.find((t) => t.key === key)!.data);

describe('the style of a page', () => {
  it('is the simulation unless the address asks for the arcade one', () => {
    expect(styleOf('?stile=arcade')).toBe('arcade');
    expect(styleOf(new URLSearchParams('pista=monza&stile=arcade'))).toBe('arcade');
    for (const q of ['', '?stile=', '?stile=ARCADE', '?stile=simulazione', '?stile=altro', '?arcade']) expect(styleOf(q), q).toBe('simulazione');
  });

  it('is asked by a menu whose address names neither, and then the address says it', () => {
    for (const q of ['', '?nopad', '?stile=', '?stile=altro', '?stile=ARCADE']) expect(styleAsked(q), q).toBe(false);
    for (const s of ['arcade', 'simulazione'] as const) {
      expect(withStyle('?nopad&stile=altro', s)).toBe(`?nopad=&stile=${s}`);
      expect(styleAsked(withStyle('', s))).toBe(true);
      expect(styleOf(withStyle('', s))).toBe(s);
    }
    // the simulation once chosen goes on too: the way back from a race does not ask again
    expect(sessionQuery('monza', 'mini-cooper-s', 'nauda', 1, '?stile=simulazione').get('stile')).toBe('simulazione');
    expect(styled('/linee-racer/', '?pista=monza&stile=simulazione')).toBe('/linee-racer/?stile=simulazione');
  });

  it('the next visit has the last choice in front, the first one the arcade', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
    expect(lastStyle()).toBe('arcade');
    chooseStyle('simulazione');
    expect(lastStyle()).toBe('simulazione');
    chooseStyle('arcade');
    expect(lastStyle()).toBe('arcade');
    vi.unstubAllGlobals();
  });

  it('a championship round, the race of the day and a lesson are never arcade', () => {
    expect(arcadeSession(new URLSearchParams('pista=monza&stile=arcade'))).toBe(true);
    expect(arcadeSession(new URLSearchParams('pista=monza&stile=arcade&gara=3'))).toBe(true);
    for (const q of ['campionato=2', 'giorno=2027-01-02', 'lezione=frenata']) expect(arcadeSession(new URLSearchParams(`stile=arcade&${q}`)), q).toBe(false);
    expect(arcadeSession(new URLSearchParams('pista=monza'))).toBe(false);
  });

  it('goes on from a page to the next: a menu opened in it starts its sessions in it, and they come back to it', () => {
    expect(sessionQuery('monza', 'mini-cooper-s', 'nauda', 1, '?stile=arcade').get('stile')).toBe('arcade');
    expect(sessionQuery('monza', 'mini-cooper-s', 'nauda', 1, '?nopad&stile=arcade').toString()).toBe('pista=monza&auto=mini-cooper-s&pilota=nauda&gara=1&nopad=&stile=arcade');
    expect(sessionQuery('monza', 'mini-cooper-s', 'nauda', 1, '').has('stile')).toBe(false);
    expect(keepStyle('?stile=altro', new URLSearchParams('pista=monza')).toString()).toBe('pista=monza');
    expect(styled('/linee-racer/', '?pista=monza&stile=arcade')).toBe('/linee-racer/?stile=arcade');
    expect(styled('/linee-racer/?schermata=campionato', new URLSearchParams('stile=arcade'))).toBe('/linee-racer/?schermata=campionato&stile=arcade');
    expect(styled('/linee-racer/', '?pista=monza')).toBe('/linee-racer/');
  });
});

describe('a session in the arcade style', () => {
  let openCourse: typeof import('../src/race/world').openCourse;
  beforeAll(async () => {
    installPage();
    openCourse = (await import('../src/race/world')).openCourse;
  });
  afterAll(() => { vi.unstubAllGlobals(); });
  const course = (q: string) => openCourse(new URLSearchParams(q));

  it('starts in the view the player has chosen, like the simulation', () => {
    expect(course('pista=monza&stile=arcade').cfg.camera).toBe(course('pista=monza').cfg.camera);
    expect(course('pista=monza&stile=arcade&cam=1').cfg.camera).toBe(1);
    expect(course('pista=monza').cfg.camera).toBe(0);
  });

  it('has the plain rules of a race: nothing wears out, breaks or turns to rain', () => {
    const asked = 'pista=monza&gara=12&usura=1&benzina=mezza&danni=1&meteo=variabile&qualifica=1&avversari=5';
    const sim = course(asked), arcade = course(`${asked}&stile=arcade`);
    expect(sim.arcade).toBe(false);
    expect(sim.rules).toMatchObject({ wear: true, fuel: 'mezza', damage: true, qualifying: true, opponents: 5 });
    expect(sim.changeable).toBe(true);
    expect(arcade.arcade).toBe(true);
    expect(arcade.rules).toMatchObject({ wear: false, fuel: 'tutta', damage: false, qualifying: true, opponents: 5 });
    expect(arcade.changeable).toBe(false);
    // rain from the start is still rain
    expect(course('pista=monza&stile=arcade&meteo=pioggia').rain).toBe(true);
  });

  it('is not what the race of the day, a championship round and a lesson are driven in', () => {
    for (const q of ['giorno=2027-01-02', 'campionato=1', 'lezione=frenata']) {
      const c = course(`pista=monza&gara=12&usura=1&stile=arcade&${q}`);
      expect(c.arcade, q).toBe(false);
      expect(c.cfg.camera, q).toBe(0);
      expect(c.rules.wear, q).toBe(true);
    }
  });
});

describe('the arcade car', () => {
  const m3 = carById('bmw-m3-e30').params;

  it('is the car of the simulation with the numbers of ARCADE', () => {
    const pace = arcadeParams(m3), p = arcadeHandling(pace);
    // the pace is all the autopilot's car gets: its tyres, its steering and its inertia are the simulation's
    for (const k of ['tyreB', 'tyreC', 'maxSteer', 'Iz', 'damperFront', 'damperRear'] as const) expect(pace[k], k).toBe(m3[k]);
    // and the handling changes nothing of the pace
    for (const k of ['finalDrive', 'dragCoef', 'offroadGrip'] as const) expect(p[k], k).toBe(pace[k]);
    expect(p.rearGrip).toBeCloseTo(m3.rearGrip * ARCADE.rearGrip, 9);
    expect(p.torqueCurve).toEqual(pace.torqueCurve);
    expect(p.torqueCurve.map(([rpm]) => rpm)).toEqual(m3.torqueCurve.map(([rpm]) => rpm));
    p.torqueCurve.forEach(([, nm], i) => expect(nm).toBeCloseTo(m3.torqueCurve[i][1] * ARCADE.torque, 9));
    expect(p.finalDrive).toBeCloseTo(m3.finalDrive / ARCADE.gearing, 9);
    expect(p.dragCoef).toBeCloseTo(m3.dragCoef * ARCADE.drag, 9);
    expect(p.brakeForce).toBeCloseTo(m3.brakeForce * ARCADE.brakes * ARCADE.ownGrip, 9);
    expect(p.handbrakeForce).toBeCloseTo(m3.handbrakeForce * ARCADE.brakes * ARCADE.ownGrip, 9);
    expect(p.Iz).toBeCloseTo(m3.Iz * ARCADE.yawInertia, 9);
    // lower by as much as it grips more, or the wheels inside a bend would leave the road; the player's lower still
    expect(ARCADE.cgHeight * ARCADE.grip).toBeCloseTo(1, 9);
    expect(pace.h).toBeCloseTo(m3.h * ARCADE.cgHeight, 9);
    expect(p.h).toBeCloseTo(pace.h * ARCADE.lower, 9);
    expect(p.damperFront).toBeCloseTo(m3.damperFront * ARCADE.dampers, 9);
    expect(p.damperRear).toBeCloseTo(m3.damperRear * ARCADE.dampers, 9);
    expect(p.maxSteer).toBeGreaterThan(m3.maxSteer);
    expect(p.maxSteer).toBeLessThanOrEqual(ARCADE.steerMost);
    expect(p.speedLimit).toBe(Infinity);
    // what is left alone: the gears, the revs (and so the sound), the mass, and how grip falls with load
    expect(p.gears).toEqual(m3.gears);
    expect(p.redlineRpm).toBe(m3.redlineRpm);
    expect(p.mass).toBe(m3.mass);
    expect(p.loadSensitivity).toBe(m3.loadSensitivity);
    expect(p.mu).toBe(m3.mu);
    // the car it was made from is not touched
    expect(m3.finalDrive).toBe(carById('bmw-m3-e30').params.finalDrive);
  });

  it('has a tyre that keeps its grip past the peak, at the same slip angle', () => {
    const p = arcadeHandling(arcadeParams(m3));
    expect(p.tyreC).toBe(ARCADE.tyreShape);
    expect(alphaPeakOf(p.tyreB, p.tyreC)).toBeCloseTo(alphaPeakOf(m3.tyreB, m3.tyreC), 12);
    // far past the peak: 97% of it, against the 82% of the tyre it was
    const kept = (C: number) => Math.sin(C * Math.atan(Math.tan(Math.PI / (2 * C)) * 6));
    expect(kept(p.tyreC)).toBeGreaterThan(0.95);
    expect(kept(m3.tyreC)).toBeLessThan(0.9);
    // applied again it changes nothing, and after a change of tyres it is back
    expect(arcadeTyres(p).tyreB).toBeCloseTo(p.tyreB, 9);
    const car = new Car(m3);
    makeArcade(car, null, true);
    car.setTyres(TYRES[2]);
    expect(car.p.tyreC).toBe(TYRES[2].C);
    car.p = arcadeTyres(car.p);
    expect(car.p.tyreC).toBe(ARCADE.tyreShape);
    expect(alphaPeakOf(car.p.tyreB, car.p.tyreC)).toBeCloseTo(alphaPeakOf(TYRES[2].B, TYRES[2].C), 12);
  });

  it('has its grip as a number of its own, so that the rain takes from each compound what it takes', () => {
    const car = new Car(m3), sim = new Sim(car, new Track(TRACK_ANELLO));
    expect(car.grip).toBe(1);
    expect(car.drift).toBeNull();
    expect(sim.scrub).toBe(0.45);
    makeArcade(car, sim, true);
    const own = ARCADE.grip * ARCADE.ownGrip;
    expect(car.grip).toBe(own);
    expect(car.weatherGrip).toBe(own);
    expect(car.roadGrip).toBe(own);
    car.wet = 1;
    expect(car.weatherGrip).toBeCloseTo(own * gripInWet({ mu: m3.mu }, 1), 12);
    expect(car.drift).toBe(ARCADE.drift);
    expect(sim.scrub).toBe(ARCADE.wallScrub);
    expect(car.p.tyreC).toBe(ARCADE.tyreShape);
    // the autopilot's car has the pace, and neither the handling nor the aid to the slides
    const rival = new Car(m3);
    makeArcade(rival, null, false);
    expect(rival.drift).toBeNull();
    expect(rival.grip).toBe(ARCADE.grip);
    expect(rival.p.tyreC).toBe(m3.tyreC);
    expect(rival.p.Iz).toBe(m3.Iz);
    expect(rival.p.finalDrive).toBe(car.p.finalDrive);
  });

  it('tyres that neither warm up nor cool down', () => {
    const car = new Car(m3);
    makeArcade(car, null, true);
    car.setSpeed(40);
    const t0 = car.wheels.map((w) => w.temp);
    for (let i = 0; i < 2000; i++) car.step(DT, { throttle: 1, brake: 0, steer: 0.5, handbrake: 0 });
    expect(car.wheels.map((w) => w.temp)).toEqual(t0);
    expect(t0[0]).toBe(car.p.tyreTempLo);
  });

  // (measured on the whole garage when the numbers were chosen: see the comment of ARCADE)
  it('is driven cleanly by the autopilot of the simulation, and laps a good deal faster', () => {
    for (const key of ['monza', 'monaco']) {
      const track = trackOf(key);
      for (const id of ['bmw-m3-e30', 'mini-cooper-s', 'ferrari-f40']) {
        const entry = carById(id), ref = entry.data.laps![key];
        const lap = aiLap(entry.params, track, 1, 900, false, undefined, (c, s) => makeArcade(c, s, false));
        expect(lap.clean, `${id} at ${key}`).toBe(true);
        expect(lap.lap / ref[0]!, `${id} at ${key}`).toBeLessThan(0.88);
        expect(lap.lap / ref[0]!, `${id} at ${key}`).toBeGreaterThan(0.7);
        expect(lap.vmax, `${id} at ${key}`).toBeGreaterThan(1.15 * ref[2]);
      }
    }
  }, 120_000);

  it('the opponents of a race get its pace, each with its own physics', () => {
    const track = new Track(TRACK_ANELLO), entry = carById('bmw-m3-e30');
    const car = new Car(entry.params), sim = new Sim(car, track);
    const field = new RaceField(track, { car, sim, entry }, 3, 1, undefined, 'facile', 1, undefined, { prepare: (c, s) => makeArcade(c, s, false) });
    for (const r of field.racers.slice(1)) {
      expect(r.car.grip).toBe(ARCADE.grip);
      expect(r.car.drift).toBeNull();
      expect(r.sim.scrub).toBe(ARCADE.wallScrub);
      expect(r.car.p.tyreC).toBe(entry.params.tyreC);
      expect(r.car.p.finalDrive).toBeCloseTo(entry.params.finalDrive / ARCADE.gearing, 9);
    }
    // the player's car is made by the session, not by the field
    expect(field.player.car.grip).toBe(1);
  });
});

describe('the slide of the arcade car', () => {
  const beta = (car: Car): number => Math.atan2(car.vy, car.vx) * DEG;
  const MAX = ARCADE.drift.maxAngle * DEG;

  /** a car at `kmh` on flat asphalt, in the gear for it; `aid`: it is the player's */
  function carAt(id: string, kmh: number, aid = true, arcade = true): Car {
    const car = new Car(carById(id).params);
    if (arcade) makeArcade(car, null, aid);
    car.assists = { tc: true, abs: true };
    car.setSpeed(kmh / 3.6);
    while (car.gear < car.p.gears.length && car.wheelRpm() > 0.8 * car.p.shiftUpRpm) car.gear++;
    return car;
  }
  /** seconds of driving as the frame loop does it: the hand, the steering assist, the step */
  function drive(car: Car, secs: number, hand: number, ctl: Partial<CarInput> | ((t: number) => Partial<CarInput>) = {}, each?: (t: number) => void): void {
    for (let i = 0; i < Math.round(secs / DT); i++) {
      car.steerWish = hand;
      car.step(DT, { throttle: 1, brake: 0, handbrake: 0, steer: car.assistSteer(hand), ...(typeof ctl === 'function' ? ctl(i * DT) : ctl) });
      each?.(i * DT);
    }
  }
  /** steer, a touch of the handbrake, and hold */
  const tap = (t: number): Partial<CarInput> => ({ handbrake: t < 0.3 ? 1 : 0 });

  it('starts with the steering and a touch of the handbrake, holds its angle and keeps its speed: rear, front and four-wheel drive', () => {
    for (const id of ['bmw-m3-e30', 'mini-cooper-s', 'lancia-delta-evo']) {
      const car = carAt(id, 120);
      const v0 = car.speed, h0 = car.heading;
      let widest = 0;
      drive(car, 1.5, 1, tap, () => { widest = Math.max(widest, Math.abs(beta(car))); });
      expect(car.drifting, id).toBe(true);
      // the hand to the left: the nose is to the left of where the car goes
      expect(-beta(car), id).toBeGreaterThan(0.8 * MAX);
      drive(car, 2.5, 1, {}, () => { widest = Math.max(widest, Math.abs(beta(car))); });
      expect(-beta(car), id).toBeGreaterThan(0.8 * MAX);
      expect(widest, id).toBeLessThan(MAX + 3);
      expect(car.drifting, id).toBe(true);
      // it has turned to the left all the while, and has not slowed down for it
      expect((car.heading - h0) * DEG, id).toBeGreaterThan(70);
      expect(car.speed / v0, id).toBeGreaterThan(0.88);
      // the wheels point where the car goes: the steering assist holds them there
      expect(car.steerAngle, id).toBeLessThan(0);

      // the hand back in the middle: straight within a second, without a swing the other way, and the slide is over
      let straightAt = NaN, beyond = 0;
      drive(car, 1.5, 0, {}, (t) => {
        if (isNaN(straightAt) && Math.abs(beta(car)) < 3) straightAt = t;
        beyond = Math.max(beyond, beta(car));
      });
      expect(straightAt, id).toBeLessThan(1);
      expect(beyond, id).toBeLessThan(2);
      expect(car.drifting, id).toBe(false);
      expect(Math.abs(car.yawRate * DEG), id).toBeLessThan(2);
    }
  });

  it('is as wide as the hand asks, on either side', () => {
    const half = carAt('bmw-m3-e30', 120), right = carAt('bmw-m3-e30', 120), left = carAt('bmw-m3-e30', 120);
    drive(half, 3, 0.5, tap);
    drive(right, 3, -1, tap);
    drive(left, 3, 1, tap);
    expect(-beta(half)).toBeGreaterThan(0.4 * MAX);
    expect(-beta(half)).toBeLessThan(0.6 * MAX);
    // (a car is not the same on its two sides to the last digit: the differential, the order of the wheels)
    expect(beta(right)).toBeCloseTo(-beta(left), 1);
    expect(right.heading).toBeCloseTo(-left.heading, 2);
  });

  it('goes from one side to the other with the hand, without ending in between', () => {
    const car = carAt('bmw-m3-e30', 130);
    drive(car, 2, 1, tap);
    let out = false;
    drive(car, 2, -1, {}, () => { out ||= !car.drifting; });
    expect(out).toBe(false);
    expect(beta(car)).toBeGreaterThan(0.8 * MAX);
  });

  it('does not hop: thrown from side to side every wheel stays on the road', () => {
    for (const id of ['bmw-m3-e30', 'mini-cooper-s', 'lancia-delta-evo', 'porsche-911-gt3-rs']) {
      const car = carAt(id, 120);
      let up = 0, lean = 0, hand = 0;
      for (let k = 0; k < 8; k++) {
        // (the hand goes over as fast as the keys take it there)
        for (let ms = 0; ms < 1200; ms++) {
          hand += Math.max(-ARCADE.keys.reverse * DT, Math.min(ARCADE.keys.reverse * DT, (k % 2 ? -1 : 1) - hand));
          drive(car, DT, hand, { throttle: car.speed < 33 ? 0.6 : 0 });
          if (car.wheels.some((w) => w.Fz === 0)) up++;
          lean = Math.max(lean, Math.abs(car.bodyRoll) * DEG);
        }
      }
      // (with the height and the dampers of the simulation: a wheel up four fifths of the time, 11 to 25 degrees)
      expect(up / 9600, id).toBeLessThan(0.02);
      expect(lean, id).toBeLessThan(5);
    }
  });

  it('starts by itself with the steering held right over on the throttle, narrower, and keeps its speed', () => {
    const EASY = ARCADE.drift.easyAngle * DEG;
    for (const id of ['bmw-m3-e30', 'mini-cooper-s', 'lancia-delta-evo']) {
      const car = carAt(id, 120), v0 = car.speed;
      drive(car, ARCADE.drift.heldFor - 0.05, 1);
      expect(car.drifting, id).toBe(false);
      drive(car, 2.5, 1);
      expect(car.drifting, id).toBe(true);
      expect(-beta(car), id).toBeGreaterThan(0.8 * EASY);
      expect(-beta(car), id).toBeLessThan(EASY + 3);
      expect(car.speed / v0, id).toBeGreaterThan(0.95);
      // the handbrake widens it
      drive(car, 1.5, 1, tap);
      expect(-beta(car), id).toBeGreaterThan(0.8 * MAX);
      drive(car, 1.5, 0);
      expect(car.drifting, id).toBe(false);
    }
  });

  it('a touch of the steering flat out on a straight moves the car a little, and it runs straight again at once', () => {
    for (const id of ['bmw-m3-e30', 'ferrari-f40', 'ford-mustang-1965', 'mini-cooper-s']) for (const kmh of [120, 180, 240]) {
      const car = carAt(id, kmh), what = `${id} at ${kmh}`;
      let widest = 0;
      const look = () => { widest = Math.max(widest, Math.abs(beta(car))); };
      drive(car, 0.25, 1, {}, look);
      drive(car, 1, 0, {}, look);
      // (before the tail was held: the F40 turned by 78 degrees, the Mustang by 69 and slid 24)
      expect(Math.abs(car.heading * DEG), what).toBeLessThan(15);
      expect(widest, what).toBeLessThan(6);
      expect(Math.abs(car.yawRate * DEG), what).toBeLessThan(2);
      expect(car.drifting, what).toBe(false);
    }
  });

  it('the travel of the steering is spread over the grip: a quarter of it is a gentle bend, not the tightest', () => {
    for (const kmh of [120, 180, 240]) {
      const bend = (hand: number): number => { 
        const car = carAt('bmw-m3-e30', kmh);
        // the force across the car once the bend is settled, and before a slide starts by itself
        let sum = 0;
        drive(car, 0.45, hand, {}, (t) => { if (t >= 0.3) sum += car.ay; });
        return sum;
      };
      const quarter = bend(0.25) / bend(1);
      // (with the steering of the simulation a quarter of the travel already asks for all the grip)
      expect(quarter, `${kmh}`).toBeGreaterThan(0.2);
      expect(quarter, `${kmh}`).toBeLessThan(0.75);
      expect(bend(0.5), `${kmh}`).toBeGreaterThan(bend(0.25));
    }
  });

  it('starts with the brake and the steering well over, as a bend is entered', () => {
    const car = carAt('bmw-m3-e30', 130), straight = carAt('bmw-m3-e30', 130), gentle = carAt('bmw-m3-e30', 130);
    drive(car, 1, 1, (t) => (t < 0.3 ? { throttle: 0, brake: 1 } : {}));
    expect(car.drifting).toBe(true);
    expect(-beta(car)).toBeGreaterThan(0.6 * ARCADE.drift.easyAngle * DEG);
    drive(straight, 1, 0, { throttle: 0, brake: 1 });
    expect(straight.drifting).toBe(false);
    drive(gentle, 1, 0.4, { throttle: 0, brake: 1 });
    expect(gentle.drifting).toBe(false);
  });

  it('does not start with short touches of the steering, off the throttle, or with the handbrake alone', () => {
    const tapped = carAt('bmw-m3-e30', 120), lifted = carAt('bmw-m3-e30', 120), pulled = carAt('bmw-m3-e30', 120);
    for (let k = 0; k < 6; k++) { drive(tapped, 0.3, 1); drive(tapped, 0.2, 0); }
    expect(tapped.drifting).toBe(false);
    expect(Math.abs(beta(tapped))).toBeLessThan(12);
    drive(lifted, 2, 1, { throttle: 0 });
    expect(lifted.drifting).toBe(false);
    const v0 = pulled.speed;
    drive(pulled, 1, 0, { handbrake: 1 });
    expect(pulled.drifting).toBe(false);
    expect(pulled.speed).toBeGreaterThan(v0);
    expect(Math.abs(beta(pulled))).toBeLessThan(0.5);
  });

  it('is let go when the car slows down, and under that speed the handbrake is a handbrake', () => {
    const car = carAt('bmw-m3-e30', 100);
    drive(car, 1.5, 1, tap);
    expect(car.drifting).toBe(true);
    // off the throttle the sliding tyres take the speed away
    drive(car, 6, 1, { throttle: 0 });
    expect(car.speed).toBeLessThan(ARCADE.drift.minSpeed);
    expect(car.drifting).toBe(false);

    const slow = carAt('bmw-m3-e30', 36);
    drive(slow, 1, 1, { throttle: 0, handbrake: 1 });
    expect(slow.drifting).toBe(false);
    // the rear wheels are locked, and the car has lost most of its speed
    expect(slow.wheels[2].omega).toBe(0);
    expect(slow.wheels[3].omega).toBe(0);
    expect(slow.speed).toBeLessThan(5);
  });

  it('ends when the car is put back on the track', () => {
    const car = carAt('bmw-m3-e30', 120);
    drive(car, 1, 1, tap);
    expect(car.drifting).toBe(true);
    car.reset(0, 0, 0);
    expect(car.drifting).toBe(false);
    drive(car, 0.5, 0);
    expect(Math.abs(car.yawRate)).toBeLessThan(1e-6);
  });

  it('is not there for the autopilot, whose handbrake brakes', () => {
    const car = carAt('bmw-m3-e30', 120, false), v0 = car.speed;
    drive(car, 1, 1, { throttle: 0, handbrake: 1 });
    expect(car.drifting).toBe(false);
    expect(car.wheels[2].omega).toBe(0);
    expect(car.speed).toBeLessThan(0.85 * v0);
  });
});

describe('the simulation with the arcade style in the game', () => {
  it('does not read the hand: a car that is not arcade drives the same whatever it is', () => {
    const run = (hand: number): number[] => {
      const car = new Car(carById('ferrari-f40').params);
      car.setSpeed(50);
      for (let i = 0; i < 3000; i++) {
        car.steerWish = hand;
        car.step(DT, { throttle: i < 1500 ? 1 : 0, brake: i > 2500 ? 1 : 0, steer: 0.1, handbrake: i > 1000 && i < 1300 ? 1 : 0 });
      }
      return [car.x, car.z, car.heading, car.vx, car.vy, car.yawRate, ...car.wheels.map((w) => w.omega), ...car.wheels.map((w) => w.temp)];
    };
    expect(run(1)).toEqual(run(0));
    expect(run(-1)).toEqual(run(0));
  });
});

describe('the hands of the arcade style', () => {
  const listeners = new Map<string, ((e: { code: string; preventDefault(): void }) => void)[]>();
  const key = (type: 'keydown' | 'keyup', code: string) => listeners.get(type)?.forEach((fn) => fn({ code, preventDefault() {} }));
  let InputClass: typeof import('../src/input').Input;
  beforeAll(async () => {
    vi.stubGlobal('addEventListener', (type: string, fn: (e: { code: string; preventDefault(): void }) => void) => {
      listeners.set(type, [...(listeners.get(type) ?? []), fn]);
    });
    if (typeof navigator === 'undefined') vi.stubGlobal('navigator', {});
    InputClass = (await import('../src/input')).Input;
  });

  it('the keys turn the wheel at the speed they always had, and faster with the numbers of ARCADE', () => {
    const lock = (arcade: boolean): number => {
      const input = new InputClass();
      if (arcade) input.keySteer = ARCADE.keys;
      key('keydown', 'ArrowLeft');
      let steer = 0;
      for (let f = 0; f < 6; f++) steer = input.read(1 / 60).steer;
      key('keyup', 'ArrowLeft');
      return steer;
    };
    expect(lock(false)).toBeCloseTo(0.1 * 2.2, 9);
    expect(lock(true)).toBeCloseTo(0.1 * ARCADE.keys.turn, 9);
  });

  it('the hand is where the keys put it, whatever the steering assist lets through', () => {
    const input = new InputClass();
    key('keydown', 'ArrowLeft');
    let drv = input.read(1 / 60);
    for (let f = 0; f < 11; f++) {
      // the assist holds the wheels to the right of straight: a slide to the left being caught
      input.limitSteer(-0.3);
      drv = input.read(1 / 60);
    }
    key('keyup', 'ArrowLeft');
    expect(drv.steer).toBeLessThan(0);
    expect(drv.hand).toBeCloseTo(0.2 * 2.2, 9);
  });

  it('on a touch screen the hand is the thumb itself, not what the speed makes of it', () => {
    const s = new TouchSteer();
    expect(s.hand).toBe(0);
    s.down();
    s.move(-DRAG.useful / 2);
    expect(s.hand).toBeCloseTo(0.5, 9);
    s.move(3 * DRAG.useful);
    expect(s.hand).toBe(-1);
    s.up();
    expect(s.hand).toBe(0);
    s.tilt(100);
    s.frame(1 / 60, null);
    expect(s.hand).toBe(1);
  });
});
