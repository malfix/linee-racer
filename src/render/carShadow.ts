import * as THREE from 'three';
import type { CarSize } from '../realCars/size';

/**
 * The shadow a car in the air drops straight down on the road, drawn like
 * every solid here: a dark patch inside a grey outline, one for the body and
 * one for each tyre. The patch is what shows on the grey asphalt by day; the
 * outline what is left of it on a wet road or at night, where the asphalt is
 * nearly black itself. It is what tells from behind the car, where the player
 * sits, that the wheels have left the road: they part from the shadow.
 *
 * Each point is as strong as the wheels around it are high: nothing beside a
 * wheel that stands on the road, so a car on its four wheels shows none, and
 * one that lifts a wheel only that corner.
 *
 * One mesh and one set of lines for all the cars of a race, drawn only while a
 * wheel of one of them is off the road.
 */

/** above the road (m): over the paint of its lines, and over a road that is not quite flat under the car */
const LIFT = 0.03;
/** a wheel this far off the road drops a shadow; at the other height it is at its clearest (m) */
const FROM = 0.01, FULL = 0.08;
/** where it is clearest: the grey of the outline (linear), and how much of the road the patch hides */
const GREY = 0.35;
const COVER = 0.75;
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
  /** the triangles inside the outlines: indices of points */
  inside: number[];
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
  const middle = (front + rear) / 2, nose = middle + size.nose, half = size.track / 2, at: number[] = [], inside: number[] = [];
  // (every outline is convex: a fan from its first point fills it)
  const loop = (points: Point[]): void => {
    const first = at.length / 2;
    for (let i = 1; i < points.length; i++) {
      if (i > 1 && i < points.length - 1) inside.push(first, first + 2 * i - 2, first + 2 * i - 1);
      at.push(...points[i - 1], ...points[i]);
    }
  };
  loop(outline((size.width / 2) * (size.openWheel ? OPEN_BODY : 1), nose, nose - size.length));
  const { rF, rR, wF, wR } = size.wheels;
  const tyre = (x: number, z: number, r: number, w: number): void => {
    loop([[x - w / 2, z - r], [x + w / 2, z - r], [x + w / 2, z + r], [x - w / 2, z + r], [x - w / 2, z - r]]);
  };
  for (const x of [half, -half]) {
    tyre(x, front, rF, wF);
    for (const z of size.rears?.map((u) => u + middle) ?? [rear]) tyre(x, z, rR, wR);
  }
  return { points: Float32Array.from(at), inside, front, rear, half };
}

export class CarShadows {
  readonly object = new THREE.Group();
  readonly lines: THREE.LineSegments;
  readonly patch: THREE.Mesh;
  private readonly pos = new THREE.BufferAttribute(new Float32Array(CARS * POINTS * 3), 3).setUsage(THREE.DynamicDrawUsage);
  /** white, and in the fourth number how strong the shadow is there */
  private readonly ink = new THREE.BufferAttribute(new Float32Array(CARS * POINTS * 4).fill(1), 4).setUsage(THREE.DynamicDrawUsage);
  private readonly index = new THREE.BufferAttribute(new Uint16Array(CARS * POINTS * 1.5), 1).setUsage(THREE.DynamicDrawUsage);
  /** points in use this frame, and corners of the patches */
  private n = 0;
  private corners = 0;

  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', this.pos);
    g.setAttribute('color', this.ink);
    const look = { vertexColors: true, transparent: true, depthWrite: false };
    const m = new THREE.LineBasicMaterial({ ...look, color: new THREE.Color().setScalar(GREY) });
    m.userData.light = { floor: NIGHT_FLOOR };
    this.lines = new THREE.LineSegments(g, m);
    // the same points, and the triangles between them; black whatever the light (fog: false, src/render/atmosphere.ts)
    const inner = new THREE.BufferGeometry();
    inner.setAttribute('position', this.pos);
    inner.setAttribute('color', this.ink);
    inner.setIndex(this.index);
    this.patch = new THREE.Mesh(inner, new THREE.MeshBasicMaterial({ ...look, color: 0x000000, opacity: COVER, fog: false, side: THREE.DoubleSide }));
    // over the road and the tyre marks on it, the outline over the patch
    this.patch.renderOrder = 7;
    this.lines.renderOrder = 8;
    this.lines.frustumCulled = this.patch.frustumCulled = false; // it is wherever a car is
    this.object.visible = false;
    this.object.add(this.patch, this.lines);
  }

  /** a new frame: no shadow yet */
  begin(): void {
    this.n = this.corners = 0;
  }

  /**
   * The shadow of a car standing at (x, z) with this heading, whose wheels are
   * `gaps` off the road, `level` high under them (m; FL, FR, RL, RR).
   */
  add(shape: ShadowShape, x: number, z: number, heading: number, gaps: ArrayLike<number>, level: ArrayLike<number>): void {
    const { points, inside, front, rear, half } = shape;
    if (!(Math.max(gaps[0], gaps[1], gaps[2], gaps[3]) > FROM) || this.n + points.length / 2 > CARS * POINTS) return;
    const p = this.pos.array, c = this.ink.array, sh = Math.sin(heading), ch = Math.cos(heading);
    const tri = this.index.array;
    for (let i = 0; i < inside.length; i++) tri[this.corners++] = this.n + inside[i];
    for (let i = 0, o = this.n * 3, k = this.n * 4 + 3; i < points.length; i += 2, o += 3, k += 4) {
      const left = points[i], fwd = points[i + 1];
      // where the point is among the four wheels: 1 = at the front axle, at the left wheels
      const u = (fwd - rear) / (front - rear), v = 0.5 + left / (2 * half);
      p[o] = x + sh * fwd + ch * left;
      p[o + 1] = LIFT + u * (v * level[0] + (1 - v) * level[1]) + (1 - u) * (v * level[2] + (1 - v) * level[3]);
      p[o + 2] = z + ch * fwd - sh * left;
      const a = Math.min(1, Math.max(0, u)), b = Math.min(1, Math.max(0, v));
      const gap = a * (b * gaps[0] + (1 - b) * gaps[1]) + (1 - a) * (b * gaps[2] + (1 - b) * gaps[3]);
      c[k] = Math.min(1, Math.max(0, (gap - FROM) / (FULL - FROM)));
    }
    this.n += points.length / 2;
  }

  /** every car has been asked */
  end(): void {
    this.object.visible = this.n > 0;
    if (!this.n) return;
    this.lines.geometry.setDrawRange(0, this.n);
    this.patch.geometry.setDrawRange(0, this.corners);
    for (const a of [this.pos, this.ink, this.index]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, a === this.index ? this.corners : this.n * a.itemSize);
      a.needsUpdate = true;
    }
  }
}
