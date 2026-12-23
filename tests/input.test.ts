import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CARS } from '../src/cars';
import { Car } from '../src/physics/car';

/** the page's key listeners, captured so the test can press keys */
const listeners = new Map<string, ((e: { code: string; preventDefault(): void }) => void)[]>();
const key = (type: 'keydown' | 'keyup', code: string) =>
  listeners.get(type)?.forEach((fn) => fn({ code, preventDefault() {} }));

let InputClass: typeof import('../src/input').Input;

beforeAll(async () => {
  vi.stubGlobal('addEventListener', (type: string, fn: (e: { code: string; preventDefault(): void }) => void) => {
    listeners.set(type, [...(listeners.get(type) ?? []), fn]);
  });
  if (typeof navigator === 'undefined') vi.stubGlobal('navigator', {});
  InputClass = (await import('../src/input')).Input;
});

const FRAME = 1 / 60;

/**
 * Drive the F40 with the keyboard and the steering assist at `kmh`, as race.ts
 * does each frame, and count the frames the front wheels stay on the assist's
 * limit after the key changes (the dead time the player feels).
 */
function deadFrames(kmh: number, antiWindup: boolean, then: 'release' | 'reverse'): number {
  const f40 = CARS.find((c) => c.id.includes('f40')) ?? CARS[0];
  const car = new Car(f40.params);
  car.setSpeed(kmh / 3.6);
  car.gear = 4;
  const input = new InputClass();
  listeners.get('blur')?.forEach((fn) => fn({ code: '', preventDefault() {} }));
  const frame = (): { applied: number; saturated: boolean } => {
    const drv = input.read(FRAME);
    const applied = car.assistSteer(drv.steer);
    // on the limit of the left side of the window: more key would change nothing
    const saturated = Math.abs(applied - car.assistSteer(1)) < 1e-9;
    if (antiWindup) input.limitSteer(applied);
    for (let k = 0; k < 16; k++) car.step(FRAME / 16, { throttle: 0.3, brake: 0, steer: applied, handbrake: 0 });
    return { applied, saturated };
  };
  key('keydown', 'ArrowLeft');
  for (let i = 0; i < 36; i++) frame(); // 0.6 s of left
  expect(frame().saturated, `on the limit after 0.6 s at ${kmh} km/h`).toBe(true);
  key('keyup', 'ArrowLeft');
  if (then === 'reverse') key('keydown', 'ArrowRight');
  let dead = 0;
  while (dead < 60 && frame().saturated) dead++;
  key('keyup', 'ArrowRight');
  return dead;
}

describe('keyboard steering behind the steering assist', () => {
  it('the audit finding: without anti-windup the ramp unwinds for many frames', () => {
    // 5/s back from full lock to a window of 0.1-0.3 of the lock: 8-11 frames
    expect(deadFrames(150, false, 'release')).toBeGreaterThan(5);
    expect(deadFrames(150, false, 'reverse')).toBeGreaterThan(4);
  });

  it.each([80, 150, 220])('with limitSteer the wheels move within 2 frames of the key at %i km/h', (kmh) => {
    expect(deadFrames(kmh, true, 'release')).toBeLessThanOrEqual(2);
    expect(deadFrames(kmh, true, 'reverse')).toBeLessThanOrEqual(2);
  });

  it('limitSteer leaves the ramp alone below the assist (no clamp, same value)', () => {
    const input = new InputClass();
    key('keydown', 'ArrowLeft');
    const a = input.read(FRAME).steer;
    input.limitSteer(a); // nothing was clamped
    const b = input.read(FRAME).steer;
    key('keyup', 'ArrowLeft');
    expect(a).toBeCloseTo(2.2 * FRAME, 6);
    expect(b).toBeCloseTo(2 * 2.2 * FRAME, 6);
  });

  it('the ramp restarts from the steer really applied', () => {
    const input = new InputClass();
    key('keydown', 'ArrowLeft');
    for (let i = 0; i < 40; i++) input.read(FRAME);
    expect(input.read(FRAME).steer).toBe(1);
    input.limitSteer(0.2);
    key('keyup', 'ArrowLeft');
    expect(input.read(FRAME).steer).toBeCloseTo(0.2 - 5 * FRAME, 6);
  });
});
