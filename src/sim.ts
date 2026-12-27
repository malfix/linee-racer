import type { Car, CarInput } from './physics/car';
import { APPROACH, type Bridge, type BridgePost, CAR_HEIGHT, DECK_DEPTH } from './track/bridges';
import type { Track } from './track/track';

/** body past the axles, front and rear, and past the wheel centres at the sides (m) */
const BODY_OVERHANG = 0.8;
const BODY_SIDE = 0.15;
/** autoReverse: time pinned against a wall before backing away, and how long to back away (s) */
const PINNED_BEFORE_REVERSE = 1.5;
const REVERSE_TIME = 2.2;
/** a car whose wheels are within this of a deck's asphalt is on the deck (m); under it, the nearest it gets is DECK_DEPTH + CAR_HEIGHT */
const ON_DECK = 0.6;
/** barrier contacts: restitution, and scrub friction along the barrier */
const RESTITUTION = 0.25;
const SCRUB = 0.45;

/**
 * Car + track: ground and surface under each wheel (asphalt / kerb / grass), collisions
 * with the barriers of a street circuit and with the bridges (parapets, piers).
 * Shared by the game loop and the tests.
 */
export class Sim {
  /** closest-sample hints (kept between calls → cheap local searches) */
  private groundHint = [-1];
  private wallHint = [-1];
  /**
   * Height of the ground the car stands on (m), NaN before it is known: where
   * the lap passes over itself it tells the deck from the road under it.
   */
  private level = NaN;
  /** where the lap passes over itself: the bridges, and for each the sample of its road nearest the car (-1 away from it) */
  private readonly bridges: Bridge[];
  private readonly bridgeHint: number[];
  /** the contacts of the step being worked out: any at all, and the hardest (m/s into the barrier) */
  private any = false;
  private hit = 0;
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
    car.ground = (x, z) => track.heightAt(x, z, this.groundHint, this.level);
    // each wheel reads its own surface (grip, rolling resistance, kerb ribs)
    car.terrain = (x, z) => track.terrainAt(x, z, this.groundHint, this.level);
    this.bridges = track.bridges;
    this.bridgeHint = this.bridges.map(() => -1);
  }

  /**
   * Tells which part of the lap the car is about to be put on (sample index):
   * where the lap passes over itself the nearest part is not enough to know
   * whether the car stands on the bridge or under it. Whatever it was doing
   * against a wall is over: it would go on backing away where it is put.
   */
  seedGround(index: number): void {
    this.pinned = this.backing = 0;
    this.groundHint[0] = index;
    this.wallHint[0] = index;
    this.level = this.track.samples[index].y;
  }

  /** call once per rendered frame: where the car is (HUD "ERBA", skid marks) */
  updateSurface(): void {
    const q = this.track.closest(this.car.x, this.car.z, this.trackIndex);
    this.trackIndex = q.index;
    const lat = Math.abs(q.lateral);
    // (a deck is paved up to its parapets)
    this.onGrass = !this.track.hasWalls && lat > this.track.halfWidth(q.index) + 0.5 && !(this.track.isDeck(q.index) && lat <= this.track.pavedOffset(q.index));
  }

  /** fraction of wheels on a kerb (0..1); one passing over it in the air is not on it */
  get onKerb(): number {
    return this.car.wheels.reduce((a, w) => a + (w.Fz > 0 ? w.kerb : 0), 0) / 4;
  }

  step(dt: number, input: CarInput): void {
    const car = this.car;
    // the pose before the first step is the first one known to be sound
    if (!this.safe.valid && car.finite) this.safe = { x: car.x, z: car.z, heading: car.heading, valid: true };
    const wanted = input.throttle;
    if (this.backing > 0) input = this.backAway(dt);
    car.step(dt, input);
    this.sinceTouch += dt;
    if (this.bridges.length > 0) {
      const [FL, FR, RL, RR] = car.wheels;
      this.level = (FL.ground + FR.ground + RL.ground + RR.ground) / 4;
    }
    if (car.finite && (this.track.hasWalls || this.bridges.length > 0)) {
      this.any = false;
      this.hit = 0;
      if (this.track.hasWalls) this.collideWalls();
      else this.collideBridges();
      if (this.hit > 0) {
        this.lastImpact = this.touching ? Math.max(this.lastImpact, this.hit) : this.hit;
        if (!this.touching && this.hit > 3 && this.sinceTouch > 0.5) this.hits++;
      }
      this.touching = this.any;
      if (this.any) this.sinceTouch = 0;
    }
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
    // the direction of the road the car is on: by the barriers of a street circuit, elsewhere under its wheels
    const at = this.track.hasWalls ? this.wallHint[0] : this.groundHint[0];
    let err = this.track.headingAt(Math.max(0, at)) - car.heading;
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
    this.bridgeHint.fill(-1);
    this.level = NaN;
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
    if (Math.abs(q0.lateral) < track.wallOffset(q0.index) - reach) return;

    for (let k = 0; k < 6; k++) {
      const f = k < 2 ? front : k < 4 ? rear : 0;
      const l = k % 2 === 0 ? hw : -hw;
      const sh = Math.sin(car.heading), ch = Math.cos(car.heading);
      const px = car.x + sh * f + ch * l, pz = car.z + ch * f - sh * l;
      const q = track.closest(px, pz, q0.index, 8);
      const over = Math.abs(q.lateral) - track.wallOffset(q.index);
      if (over <= 0) continue;
      const smp = track.samples[q.index];
      const side = Math.sign(q.lateral);
      // outward (towards the wall)
      this.touch(f, l, px, pz, smp.nx * side, smp.nz * side, over);
    }
  }

  /**
   * One point of the body, at (f, l) in the car and (px, pz) in the world, is
   * `over` metres into a barrier whose face has the normal (nx, nz), pointing
   * from the car into it: an impulse on the rigid body at that point (see
   * collideWalls).
   */
  private touch(f: number, l: number, px: number, pz: number, nx: number, nz: number, over: number): void {
    const car = this.car, m = car.p.mass, Iz = car.p.Iz;
    const e = RESTITUTION, mu = SCRUB;
    const sh = Math.sin(car.heading), ch = Math.cos(car.heading);
    this.any = true;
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
      if (vn > this.hit) {
        this.hit = vn;
        // where the body touches the wall (for sparks)
        this.impactPoint = { x: px, y: car.bodyY + 0.4, z: pz, nx, nz };
      }
    }
    // the world velocity is kept through the change of heading
    car.setVelocityWorld(vx, vz);
    car.yawRate = w;
  }

  /**
   * Where the lap passes over itself the picture has a bridge, and so has the
   * car. Which of the two roads a car is on is told by its height, never by
   * the map alone:
   * - on the deck (and on the road up to it) the parapets and their approach
   *   rails are walls on both sides, the same contact as a street circuit's
   *   barriers: the car cannot leave the deck;
   * - beside it, where the bank is no lower than a car under the deck, the
   *   same rails and the side of the deck are a wall from the outside;
   * - under it the car drives through, between the piers (round columns),
   *   and is stopped where the bank comes up to the deck;
   * - the rails end on a post.
   */
  private collideBridges(): void {
    const car = this.car, track = this.track, p = car.p, S = track.samples, n = S.length;
    const front = p.a + BODY_OVERHANG, rear = -(p.b + BODY_OVERHANG);
    const hw = p.trackWidth / 2 + BODY_SIDE;
    const reach = Math.hypot(Math.max(front, -rear), hw) + 0.3;
    for (let b = 0; b < this.bridges.length; b++) {
      const br = this.bridges[b];
      const far = br.radius + reach;
      if ((car.x - br.cx) ** 2 + (car.z - br.cz) ** 2 > far * far) { this.bridgeHint[b] = -1; continue; }
      const y = this.level;
      for (const post of br.posts) if (y > post.bottom && y < post.top) this.collidePost(post, front, rear, hw);
      for (const pier of br.piers) if (y < pier.top) this.collidePost(pier, front, rear, hw);

      // the car against the road of the bridge: the nearest of its samples, followed from the middle of the span
      const q0 = track.closest(car.x, car.z, this.bridgeHint[b] >= 0 ? this.bridgeHint[b] : br.span.over.upper, 6);
      if ((((q0.index - br.railFirst) % n) + n) % n >= br.railCount) { this.bridgeHint[b] = -1; continue; }
      this.bridgeHint[b] = q0.index;
      const dy = y - S[q0.index].y;
      if (dy >= 1.5) continue;
      const within = Math.abs(q0.lateral) < track.pavedOffset(q0.index);
      const onDeck = dy > -ON_DECK;
      // between the rails and at their height: held in; beside them: kept out; under the deck: see below
      const under = within && !onDeck;
      if (!within && dy <= -(DECK_DEPTH + CAR_HEIGHT)) continue;
      if (under && br.openLast < 0) continue;
      const side0 = q0.lateral < 0 ? -1 : 1;
      for (let k = 0; k < 6; k++) {
        const f = k < 2 ? front : k < 4 ? rear : 0;
        const l = k % 2 === 0 ? hw : -hw;
        const sh = Math.sin(car.heading), ch = Math.cos(car.heading);
        const px = car.x + sh * f + ch * l, pz = car.z + ch * f - sh * l;
        const q = track.closest(px, pz, q0.index, 8);
        const kq = (((q.index - br.railFirst) % n) + n) % n;
        if (kq >= br.railCount) continue;
        const smp = S[q.index];
        // past the end of the rails there is nothing
        const along = (px - smp.x) * smp.tx + (pz - smp.z) * smp.tz;
        if ((kq === 0 && along < 0) || (kq === br.railCount - 1 && along > 0)) continue;
        const off = track.pavedOffset(q.index);
        if (under) {
          // where the bank comes up to the deck there is no room for a car: a wall across, at the last place with room
          if (Math.abs(q.lateral) >= off) continue;
          const ks = kq - APPROACH;
          if (ks >= br.openFirst && ks <= br.openLast) continue;
          const dir = ks < br.openFirst ? -1 : 1;
          const edge = S[(br.span.first + (dir < 0 ? br.openFirst : br.openLast)) % n];
          const over = dir * ((px - edge.x) * edge.tx + (pz - edge.z) * edge.tz);
          if (over > 0) this.touch(f, l, px, pz, edge.tx * dir, edge.tz * dir, over);
        } else if (within) {
          const over = Math.abs(q.lateral) - off;
          if (over <= 0) continue;
          const side = Math.sign(q.lateral);
          this.touch(f, l, px, pz, smp.nx * side, smp.nz * side, over);
        } else {
          const over = off - side0 * q.lateral;
          if (over > 0) this.touch(f, l, px, pz, -smp.nx * side0, -smp.nz * side0, over);
        }
      }
    }
  }

  /** the body (a box) against something round standing on the ground: the contact of collideWalls at the nearest point of the box */
  private collidePost(post: BridgePost, front: number, rear: number, hw: number): void {
    const car = this.car;
    const sh = Math.sin(car.heading), ch = Math.cos(car.heading);
    const dx = post.x - car.x, dz = post.z - car.z;
    // the post in the car: forward, left
    const cf = dx * sh + dz * ch, cl = dx * ch - dz * sh;
    let f = Math.max(rear, Math.min(front, cf)), l = Math.max(-hw, Math.min(hw, cl));
    let uf = cf - f, ul = cl - l;
    const d = Math.hypot(uf, ul);
    if (d >= post.r) return;
    let over = post.r - d;
    if (d > 1e-6) {
      uf /= d; ul /= d;
    } else {
      // its centre is inside the body (a car put there): out through the nearest face
      const faces: [number, number, number, number, number][] = [
        [front - cf, 1, 0, front, cl], [cf - rear, -1, 0, rear, cl], [hw - cl, 0, 1, cf, hw], [cl + hw, 0, -1, cf, -hw],
      ];
      let best = faces[0];
      for (const face of faces) if (face[0] < best[0]) best = face;
      over = post.r + best[0];
      [, uf, ul, f, l] = best;
    }
    this.touch(f, l, car.x + sh * f + ch * l, car.z + ch * f - sh * l, sh * uf + ch * ul, ch * uf - sh * ul, over);
  }
}
