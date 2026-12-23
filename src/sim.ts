import type { Car, CarInput } from './physics/car';
import type { Track } from './track/track';

/** body past the axles, front and rear, and past the wheel centres at the sides (m) */
const BODY_OVERHANG = 0.8;
const BODY_SIDE = 0.15;
/** autoReverse: time pinned against a wall before backing away, and how long to back away (s) */
const PINNED_BEFORE_REVERSE = 1.5;
const REVERSE_TIME = 2.2;

/**
 * Car + track: ground and surface under each wheel (asphalt / kerb / grass), wall collisions.
 * Shared by the game loop and the tests.
 */
export class Sim {
  /** closest-sample hints (kept between calls → cheap local searches) */
  private groundHint = [-1];
  private wallHint = [-1];
  trackIndex = -1;
  onGrass = false;
  /** speed into the wall of the last contact, its peak while the contact lasts (m/s), for HUD/effects */
  lastImpact = 0;
  /** where the last wall contact happened and the wall normal (towards the wall) */
  impactPoint = { x: 0, y: 0, z: 0, nx: 0, nz: 0 };
  /**
   * Wall hits harder than 3 m/s since creation. Counted once per incident: the
   * tail slapping the wall right after the nose is part of the same hit.
   */
  hits = 0;
  private touching = false;
  /** simulated time since the car last touched a wall (s) */
  private sinceTouch = Infinity;
  /** car is grinding along a barrier */
  get scraping(): boolean {
    return this.touching;
  }
  /**
   * Times the car's state became non-finite and it was put back at its last sound
   * position, at rest. Should stay 0; the game can watch it to tell the player.
   */
  recoveries = 0;
  /**
   * For cars driven by the autopilot: when the car has been pushing nose-in
   * against a wall without moving, back away for a moment (the player does that
   * himself). Off by default: the input is never touched.
   */
  autoReverse = false;
  /** how long the car has been on the throttle against a wall without moving (s) */
  pinned = 0;
  /** time left of the backing-away manoeuvre (s) */
  private backing = 0;
  private safe = { x: 0, z: 0, heading: 0, valid: false };
  private sinceSafe = 0;

  constructor(readonly car: Car, readonly track: Track) {
    car.ground = (x, z) => track.heightAt(x, z, this.groundHint);
    // each wheel reads its own surface (grip, rolling resistance, kerb ribs)
    car.terrain = (x, z) => track.terrainAt(x, z, this.groundHint);
  }

  /**
   * Tells which part of the lap the car is about to be put on (sample index):
   * where the lap passes over itself the nearest part is not enough to know
   * whether the car stands on the bridge or under it.
   */
  seedGround(index: number): void {
    this.groundHint[0] = index;
  }

  /** call once per rendered frame: where the car is (HUD "ERBA", skid marks) */
  updateSurface(): void {
    const q = this.track.closest(this.car.x, this.car.z, this.trackIndex);
    this.trackIndex = q.index;
    this.onGrass = !this.track.hasWalls && Math.abs(q.lateral) > this.track.halfWidth(q.index) + 0.5;
  }

  /** fraction of wheels on a kerb (0..1) */
  get onKerb(): number {
    return this.car.wheels.reduce((a, w) => a + w.kerb, 0) / 4;
  }

  step(dt: number, input: CarInput): void {
    const car = this.car;
    // the pose before the first step is the first one known to be sound
    if (!this.safe.valid && car.finite) this.safe = { x: car.x, z: car.z, heading: car.heading, valid: true };
    const wanted = input.throttle;
    if (this.backing > 0) input = this.backAway(dt);
    car.step(dt, input);
    this.sinceTouch += dt;
    if (car.finite && this.track.hasWalls) this.collideWalls();
    if (!car.finite) { this.recover(); return; }
    // sinceTouch, not touching: a car leaning on a wall bounces off it by a hair at every step
    this.pinned = this.sinceTouch < 0.2 && wanted > 0.3 && car.speed < 1 ? this.pinned + dt : 0;
    if (this.autoReverse && this.pinned > PINNED_BEFORE_REVERSE && this.backing <= 0 && !car.manual) {
      this.backing = REVERSE_TIME;
      this.pinned = 0;
    }
    // remember where the car was sound, every 0.1 s of simulated time
    this.sinceSafe += dt;
    if (this.sinceSafe >= 0.1) {
      this.sinceSafe = 0;
      this.safe = { x: car.x, z: car.z, heading: car.heading, valid: true };
    }
  }

  /**
   * Backing away from a wall with the automatic gearbox: the brake held at a
   * standstill selects reverse and then drives it; steering brings the nose back
   * to the direction of the track.
   */
  private backAway(dt: number): CarInput {
    const car = this.car;
    this.backing -= dt;
    let err = this.track.headingAt(Math.max(0, this.wallHint[0])) - car.heading;
    err = Math.atan2(Math.sin(err), Math.cos(err));
    // going backwards, steering right turns the nose left
    const steer = car.vx < -0.2 ? -Math.max(-1, Math.min(1, err * 3)) : 0;
    // the last moments: brake the reversing car (in reverse the pedals are swapped)
    const stopping = this.backing < 0.4;
    return { throttle: stopping && car.gear < 0 ? 1 : 0, brake: stopping ? 0 : 0.7, steer, handbrake: 0 };
  }

  /**
   * A NaN anywhere in the car spreads to its whole state in one step, and the
   * track queries then throw: the frame loop dies and the game freezes. Nothing
   * should produce one, but a corrupted saved setup or a degenerate custom track
   * can: put the car back where it was last sound, standing still.
   */
  private recover(): void {
    const car = this.car, s = this.safe;
    this.recoveries++;
    this.groundHint[0] = -1;
    this.wallHint[0] = -1;
    this.touching = false;
    this.pinned = this.backing = 0;
    if (s.valid) car.reset(s.x, s.z, s.heading);
    else car.reset(this.track.samples[0].x, this.track.samples[0].z, this.track.headingAt(0));
  }

  /**
   * Barriers as a continuous wall at a fixed offset from the centerline.
   * The car's body is a box touched at six points (corners and mid-sides), and
   * each contact is an impulse on the rigid body at that point: it stops the
   * point's speed into the wall (low restitution), scrubs along it (friction)
   * and turns the car, so a corner that hits swings the car parallel to the
   * barrier. One circle at the centre with a blanket yaw damping made walls
   * sticky: a car leaning on one nose-in could not turn away, and a glancing hit
   * ground to a halt. The corners must be ahead of the front axle and behind the
   * rear one, as on a real body: with a contact point between the axles the
   * tyres' side force levers the nose further into the wall.
   */
  private collideWalls(): void {
    const car = this.car, track = this.track, p = car.p;
    const front = p.a + BODY_OVERHANG, rear = -(p.b + BODY_OVERHANG);
    const hw = p.trackWidth / 2 + BODY_SIDE;

    // far from the walls: one cheap query, as before
    const q0 = track.closest(car.x, car.z, this.wallHint[0], 6);
    this.wallHint[0] = q0.index;
    const reach = Math.hypot(Math.max(front, -rear), hw) + 0.3;
    if (Math.abs(q0.lateral) < track.wallOffset(q0.index) - reach) { this.touching = false; return; }

    const m = p.mass, Iz = p.Iz;
    const e = 0.25; // restitution
    const mu = 0.45; // scrub friction against the barrier
    let any = false, hit = 0;
    for (let k = 0; k < 6; k++) {
      const f = k < 2 ? front : k < 4 ? rear : 0;
      const l = k % 2 === 0 ? hw : -hw;
      const sh = Math.sin(car.heading), ch = Math.cos(car.heading);
      const px = car.x + sh * f + ch * l, pz = car.z + ch * f - sh * l;
      const q = track.closest(px, pz, q0.index, 8);
      const over = Math.abs(q.lateral) - track.wallOffset(q.index);
      if (over <= 0) continue;
      any = true;

      const smp = track.samples[q.index];
      const side = Math.sign(q.lateral);
      const nx = smp.nx * side, nz = smp.nz * side; // outward (towards the wall)
      // speed of the contact point along n per unit of yaw rate
      const c = f * (ch * nx - sh * nz) - l * (sh * nx + ch * nz);
      const mEff = 1 / (1 / m + (c * c) / Iz);

      let [vx, vz] = car.velocityWorld();
      let w = car.yawRate;
      // push the point back to the wall face, shared between moving and turning the car
      car.x -= (nx * over * mEff) / m;
      car.z -= (nz * over * mEff) / m;
      car.heading -= (over * mEff * c) / Iz;

      const vn = vx * nx + vz * nz + w * c;
      if (vn > 0) {
        const J = (1 + e) * vn * mEff;
        vx -= (J / m) * nx; vz -= (J / m) * nz;
        w -= (J * c) / Iz;
        // Coulomb friction along the wall, at the same point
        const tx = -nz, tz = nx;
        const ct = f * (ch * tx - sh * tz) - l * (sh * tx + ch * tz);
        const vt = vx * tx + vz * tz + w * ct;
        const mT = 1 / (1 / m + (ct * ct) / Iz);
        const Jt = Math.sign(vt) * Math.min(Math.abs(vt) * mT, mu * J);
        vx -= (Jt / m) * tx; vz -= (Jt / m) * tz;
        w -= (Jt * ct) / Iz;
        if (vn > hit) {
          hit = vn;
          // where the body touches the wall (for sparks)
          this.impactPoint = { x: px, y: car.bodyY + 0.4, z: pz, nx, nz };
        }
      }
      // the world velocity is kept through the change of heading
      car.setVelocityWorld(vx, vz);
      car.yawRate = w;
    }
    if (hit > 0) {
      this.lastImpact = this.touching ? Math.max(this.lastImpact, hit) : hit;
      if (!this.touching && hit > 3 && this.sinceTouch > 0.5) this.hits++;
    }
    this.touching = any;
    if (any) this.sinceTouch = 0;
  }
}
