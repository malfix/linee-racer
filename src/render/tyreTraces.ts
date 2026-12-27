import type { Car } from '../physics/car';
import { ASPHALT, GRASS, KERB, kerbFlick, markIntensity, rubSpeed, rutIntensity, smokeAmount, surfaceOf, tuftAmount } from './markRules';
import type { Particles } from './particles';
import { MARK_WHEELS, type TyreMarks } from './tyreMarks';

const G = 9.81;
/** cars whose tyres leave traces: the player and seven opponents */
export const TRACE_CARS = MARK_WHEELS / 4;
/** the floor strikes sparks when the road pushes on it with more than this (weights of the car), with the car going at least at this speed (m/s) */
const FLOOR_PUSH = 0.05, FLOOR_SPEED = 5;

/**
 * What the tyres of the cars leave this frame, read from the physics as it
 * stands: marks on the road and ruts in the grass (they stay: TyreMarks),
 * smoke, grass thrown up, the flick of a kerb (they pass: Particles).
 * The player's car and the opponents' alike.
 */
export class TyreTraces {
  /** the surface each wheel stood on a frame ago (255 = not seen yet) */
  private readonly surface = new Uint8Array(MARK_WHEELS).fill(255);

  constructor(private readonly marks: TyreMarks, private readonly particles: Particles | null, private readonly wet = false) {}

  /**
   * Car number `c` (0 = the player) after its physics of this frame.
   * `airborne`: draw what passes too (smoke, grass); far from the camera only
   * the marks are worth the work.
   */
  car(c: number, car: Car, dt: number, airborne = true): void {
    if (c >= TRACE_CARS) return;
    const p = car.p, marks = this.marks, particles = airborne ? this.particles : null;
    const sh = Math.sin(car.heading), ch = Math.cos(car.heading);
    const [FL, FR, RL, RR] = car.wheels;
    // the ground under the car as a plane through its four wheels: how much it rises forwards and to the left (m/m)
    const fwd = ((FL.ground + FR.ground) - (RL.ground + RR.ground)) / (2 * (p.a + p.b));
    const left = ((FL.ground + RL.ground) - (FR.ground + RR.ground)) / (2 * p.trackWidth);
    // its normal (forwards is (sh, ch), left is (ch, -sh))
    let nx = -(fwd * sh + left * ch), nz = -(fwd * ch - left * sh);
    const ny = 1 / Math.hypot(nx, 1, nz);
    nx *= ny; nz *= ny;
    const static4 = (p.mass * G) / 4;
    const speed = car.speed;
    // the car's velocity over the ground
    const vx = car.vx * sh + car.vy * ch, vz = car.vx * ch - car.vy * sh;
    for (let axle = 0; axle < 2; axle++) {
      const left = car.wheels[axle * 2], right = car.wheels[axle * 2 + 1], z = axle ? -p.b : p.a;
      // the hardest the floor struck since the last frame
      const push = car.floorHits[axle] / (p.mass * G);
      car.floorHits[axle] = 0;
      // earth strikes none
      const hard = surfaceOf(left.surfMu, left.kerb) !== GRASS || surfaceOf(right.surfMu, right.kerb) !== GRASS;
      if (particles && hard && push > FLOOR_PUSH && speed > FLOOR_SPEED) {
        const y = (left.ground + right.ground) / 2;
        particles.sparksAt(car.x + sh * z, y + 0.03, car.z + ch * z, vx / speed, vz / speed, Math.min(8, 4 * push), y);
      }
    }
    for (let i = 0; i < 4; i++) {
      const w = car.wheels[i], k = c * 4 + i;
      const x = car.x + sh * w.x + ch * w.y, z = car.z + ch * w.x - sh * w.y, y = w.ground;
      const surface = surfaceOf(w.surfMu, w.kerb);
      const load = w.Fz / static4;
      const before = this.surface[k];
      this.surface[k] = surface;
      if (surface === GRASS) {
        marks.lay(k, x, y, z, nx, ny, nz, rutIntensity(speed, w.slip, load, !w.front), GRASS);
        particles?.tufts(k, x, y, z, vx, vz, tuftAmount(speed, w.slip, load), dt);
        continue;
      }
      // how fast the tread rubs: the wheel's speed along its own plane, and the slip the tyre model made of it
      const rolling = (car.vx - car.yawRate * w.y) * Math.cos(w.steer) + (car.vy + car.yawRate * w.x) * Math.sin(w.steer);
      const rub = rubSpeed(w.kappa, w.alpha, rolling, p.lowSpeed);
      marks.lay(k, x, y, z, nx, ny, nz, markIntensity(w.slip, load, rub, this.wet), surface);
      if (!particles) continue;
      particles.smoke(k, x, y, z, smokeAmount(w.slip, load, rub, this.wet), dt);
      if (surface === KERB && before === ASPHALT && load > 0) particles.flick(x, y, z, vx, vz, kerbFlick(speed));
    }
  }

  /** the cars were moved (a restart, back on the track): no mark joins where they were to where they are */
  moved(): void {
    this.marks.liftAll();
    this.surface.fill(255);
    this.particles?.clear();
  }
}
