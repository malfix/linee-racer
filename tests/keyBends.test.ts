import { writeFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import held from './fixtures/heldInPhysics3.json';
import { Input } from '../src/input';
import { Car } from '../src/physics/car';
import { CARS, REAL_CARS } from '../src/realCars/catalogue';
import { applySetup, DEFAULT_SETUP } from '../src/setup';
import { installPage, type Page } from './helpers/racePage';

/**
 * Every car, steered with the left key at speed as a player does: the ramps of the keyboard, the steering
 * assist, the automatic aids. Where the cars held the road before their wheels could lift
 * (the third physics, commit 3062805) they still must.
 *
 * What the third physics did is in tests/fixtures/heldInPhysics3.json: for each car, a word for each of WAYS, a figure for
 * each of SPEEDS up to its top speed: 1 where it held with a clear margin (under HELD degrees there and 10 km/h
 * faster), 0 where it did not. Made by this same file in a checkout of that commit, with HELD_OUT=1.
 * A car that came later has no row: it must hold everywhere, or be in the list below with the reason.
 */
const SPEEDS = [80, 110, 140, 170, 200], HELD = 20, SPUN = 28;

interface Way {
  name: string;
  /** when the key is let go, and the throttle (s) */
  key: number;
  lift?: number;
  flat?: boolean;
  brake?: boolean;
  stick?: boolean;
}
const WAYS: Way[] = [
  { name: 'key 0.3 s', key: 0.3 },
  { name: 'key 0.5 s', key: 0.5 },
  { name: 'key held', key: 9 },
  { name: 'key held, full throttle', key: 9, flat: true },
  { name: 'key 0.5 s, throttle lifted with it', key: 0.5, lift: 0.5 },
  { name: 'key held, throttle lifted after 1 s', key: 9, lift: 1 },
  { name: 'key held, brake from 0.7 to 1.4 s', key: 9, lift: 0.7, brake: true },
  { name: 'stick held over', key: 9, stick: true },
];

/** published traits of these very cars (src/realCars/suspension.ts): the tail comes round when the throttle is shut in a fast bend */
const KNOWN = [
  'vw-golf-gti-mk1: key held, throttle lifted after 1 s, 140 km/h',
  'vw-golf-gti-mk1: key held, brake from 0.7 to 1.4 s, 140 km/h',
];

let page: Page, input: Input;
const pad = { connected: true, index: 0, axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
beforeAll(() => { page = installPage(); input = new Input(); });
afterAll(() => { vi.unstubAllGlobals(); });

/** the most the car slides (degrees): it goes straight for 0.4 s, then the bend begins */
function slide(id: string, kmh: number, way: Way): number {
  const { params: p, aids } = CARS.find((c) => c.id === id)!, car = new Car(p), v = kmh / 3.6;
  applySetup(car, DEFAULT_SETUP, aids, !way.stick);
  car.reset(0, 0, 0);
  car.setSpeed(v);
  while (car.gear < p.gears.length && car.wheelRpm() > p.shiftUpRpm * 0.75) car.gear++;
  for (const k of ['ArrowLeft', 'ArrowUp', 'ArrowDown']) page.key(k, 'keyup');
  vi.stubGlobal('navigator', { getGamepads: () => (way.stick ? [pad] : []) });
  pad.axes[0] = 0;
  input.read(1); // the ramps back to rest
  let most = 0;
  for (let t = -0.4; t < 5 && most <= SPUN; t += 0.016) {
    const steer = t >= 0 && t < way.key, gas = t < (way.lift ?? 9) && (way.flat || car.vx < v), brake = !!way.brake && t >= 0.7 && t < 1.4;
    if (way.stick) {
      pad.axes[0] = steer ? -1 : 0;
      pad.buttons[7].value = Math.max(0, Math.min(1, (v - car.vx) * 0.5 + 0.2));
    } else {
      page.key('ArrowLeft', steer ? 'keydown' : 'keyup');
      page.key('ArrowUp', gas ? 'keydown' : 'keyup');
      page.key('ArrowDown', brake ? 'keydown' : 'keyup');
    }
    const r = input.read(0.016), wheel = car.assistSteer(r.steer);
    input.limitSteer(wheel);
    // two fifths of the pedal: a car braked into a bend, not stopped in it
    for (let k = 0; k < 16; k++) car.step(0.001, { throttle: r.throttle, brake: Math.min(0.4, r.brake), steer: wheel, handbrake: 0 });
    if (car.vx > 4) most = Math.max(most, (Math.abs(Math.atan2(car.vy, car.vx)) * 180) / Math.PI);
    else if (Math.abs(car.vy) > 4) most = 90;
  }
  return most;
}

const topOf = (id: string): number => REAL_CARS.find((c) => c.id === id)!.real.vmax;
const speedsOf = (id: string): number[] => SPEEDS.filter((v) => v <= topOf(id));

it.runIf(!process.env.HELD_OUT)('steered with a key at 80 to 200 km/h, no car spins where it used to hold', () => {
  const spun: string[] = [];
  let tried = 0;
  for (const { id } of CARS) {
    const words = (held as Record<string, string>)[id] ?? WAYS.map(() => '11111').join(' ');
    WAYS.forEach((way, w) => speedsOf(id).forEach((v, i) => {
      if (words.split(' ')[w][i] !== '1') return;
      tried++;
      if (slide(id, v, way) > SPUN) spun.push(`${id}: ${way.name}, ${v} km/h`);
    }));
  }
  expect(tried).toBeGreaterThan(2500);
  expect(spun).toEqual(KNOWN);
}, 180_000);

it.runIf(process.env.HELD_OUT)('writes down what this physics holds', () => {
  const holds = (id: string, way: Way, v: number): boolean => slide(id, v, way) < HELD && (v + 10 > topOf(id) || slide(id, v + 10, way) < HELD);
  const rows = CARS.map(({ id }) => ` "${id}": "${WAYS.map((way) => speedsOf(id).map((v) => (holds(id, way, v) ? 1 : 0)).join('')).join(' ')}"`);
  writeFileSync('tests/fixtures/heldInPhysics3.json', `{\n${rows.join(',\n')}\n}\n`);
}, 600_000);
