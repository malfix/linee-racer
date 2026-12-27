import * as THREE from 'three';
import type { CarSize } from '../realCars/size';

/**
 * The shadow a car in the air drops straight down on the road. On asphalt that
 * is the black of the display a dark patch would be nothing, so it is drawn
 * like everything else here, as lines: the outline of the body and of each
 * tyre, in grey. It is what tells from behind the car, where the player sits,
 * that the wheels have left the road: they part from the shadow under them.
 *
 * Each point is as bright as the wheels around it are high: nothing beside a
 * wheel that stands on the road, so a car on its four wheels shows none, and
 * one that lifts a wheel only that corner.
 *
 * One set of lines for all the cars of a race, drawn only while a wheel of one
 * of them is off the road.
 */

/** above the road (m): over the paint of its lines, and over a road that is not quite flat under the car */
const LIFT = 0.03;
/** a wheel this far off the road drops a shadow; at the other height it is at its clearest (m) */
const FROM = 0.01, FULL = 0.08;
/** the grey of the outline, where it is clearest */
const GREY = 0.35;
/** least brightness at night, as the lines of the cars (src/render/carModel.ts): the headlights do not reach under them */
const NIGHT_FLOOR = 0.42;
/** the outline of the body is in pieces no longer than this (m): it follows the light from wheel to wheel */
const PIECE = 0.6;
/** width of the body of a single-seater, as a share of the whole car: its wheels stand out of it */
const OPEN_BODY = 0.6;
/** cars whose shadow has room: the player and seven opponents, as many as race; and points of the longest outline */
const CARS = 8, POINTS = 192;

type Point = [x: number, z: number];

/** the lines of the shadow of one kind of car seen from above, in its own frame (x to the left, z forwards) */
export interface ShadowShape {
  /** x, z of the two ends of each line */
  points: Float32Array;
  /** the front axle and the rear one of the physics, along the car (m) */
  front: number;
  rear: number;
  /** half the track (m) */
  half: number;
}

/** a rectangle with round corners: closed, in pieces */
function outline(halfWidth: number, front: number, back: number): Point[] {
  const r = 0.4 * halfWidth, out: Point[] = [];
  const add = (x: number, z: number): void => {
    const was = out.at(-1);
    if (!was) { out.push([x, z]); return; }
    const n = Math.ceil(Math.hypot(x - was[0], z - was[1]) / PIECE);
    for (let i = 1; i <= n; i++) out.push([was[0] + ((x - was[0]) * i) / n, was[1] + ((z - was[1]) * i) / n]);
  };
  for (const [quarter, side, z] of [[0, 1, front - r], [1, -1, front - r], [2, -1, back + r], [3, 1, back + r]]) {
    for (let i = 0; i <= 4; i++) {
      const a = (quarter + i / 4) * (Math.PI / 2);
      add(side * (halfWidth - r) + r * Math.cos(a), z + r * Math.sin(a));
    }
  }
  add(...out[0]);
  return out;
}

/** `front`, `rear`: the two axles of the physics, along the car from its origin (m) */
export function shadowShape(size: CarSize, front: number, rear: number): ShadowShape {
  const middle = (front + rear) / 2, nose = middle + size.nose, half = size.track / 2, at: number[] = [];
  const loop = (points: Point[]): void => { for (let i = 1; i < points.length; i++) at.push(...points[i - 1], ...points[i]); };
  loop(outline((size.width / 2) * (size.openWheel ? OPEN_BODY : 1), nose, nose - size.length));
  const { rF, rR, wF, wR } = size.wheels;
  const tyre = (x: number, z: number, r: number, w: number): void => {
    loop([[x - w / 2, z - r], [x + w / 2, z - r], [x + w / 2, z + r], [x - w / 2, z + r], [x - w / 2, z - r]]);
  };
  for (const x of [half, -half]) {
    tyre(x, front, rF, wF);
    for (const z of size.rears?.map((u) => u + middle) ?? [rear]) tyre(x, z, rR, wR);
  }
  return { points: Float32Array.from(at), front, rear, half };
}

export class CarShadows {
  readonly lines: THREE.LineSegments;
  private readonly pos = new THREE.BufferAttribute(new Float32Array(CARS * POINTS * 3), 3).setUsage(THREE.DynamicDrawUsage);
  private readonly ink = new THREE.BufferAttribute(new Float32Array(CARS * POINTS * 3), 3).setUsage(THREE.DynamicDrawUsage);
  /** points in use this frame */
  private n = 0;

  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', this.pos);
    g.setAttribute('color', this.ink);
    const m = new THREE.LineBasicMaterial({ vertexColors: true });
    m.userData.light = { floor: NIGHT_FLOOR };
    this.lines = new THREE.LineSegments(g, m);
    this.lines.frustumCulled = false; // it is wherever a car is
    this.lines.visible = false;
  }

  /** a new frame: no shadow yet */
  begin(): void {
    this.n = 0;
  }

  /**
   * The shadow of a car standing at (x, z) with this heading, whose wheels are
   * `gaps` off the road, `level` high under them (m; FL, FR, RL, RR).
   */
  add(shape: ShadowShape, x: number, z: number, heading: number, gaps: ArrayLike<number>, level: ArrayLike<number>): void {
    const { points, front, rear, half } = shape;
    if (!(Math.max(gaps[0], gaps[1], gaps[2], gaps[3]) > FROM) || this.n + points.length / 2 > CARS * POINTS) return;
    const p = this.pos.array, c = this.ink.array, sh = Math.sin(heading), ch = Math.cos(heading);
    for (let i = 0, o = this.n * 3; i < points.length; i += 2, o += 3) {
      const left = points[i], fwd = points[i + 1];
      // where the point is among the four wheels: 1 = at the front axle, at the left wheels
      const u = (fwd - rear) / (front - rear), v = 0.5 + left / (2 * half);
      p[o] = x + sh * fwd + ch * left;
      p[o + 1] = LIFT + u * (v * level[0] + (1 - v) * level[1]) + (1 - u) * (v * level[2] + (1 - v) * level[3]);
      p[o + 2] = z + ch * fwd - sh * left;
      const a = Math.min(1, Math.max(0, u)), b = Math.min(1, Math.max(0, v));
      const gap = a * (b * gaps[0] + (1 - b) * gaps[1]) + (1 - a) * (b * gaps[2] + (1 - b) * gaps[3]);
      c[o] = c[o + 1] = c[o + 2] = GREY * Math.min(1, Math.max(0, (gap - FROM) / (FULL - FROM)));
    }
    this.n += points.length / 2;
  }

  /** every car has been asked */
  end(): void {
    this.lines.visible = this.n > 0;
    if (!this.n) return;
    this.lines.geometry.setDrawRange(0, this.n);
    for (const a of [this.pos, this.ink]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.n * 3);
      a.needsUpdate = true;
    }
  }
}
