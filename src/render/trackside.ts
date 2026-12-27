import * as THREE from 'three';
import type { Track } from '../track/track';
import { brakeBoards } from '../track/corners';
import {
  CHEVRON_HALF, duneSection, FENCE_LAT, GANTRY_HALF, hangarCount, LANDMARK_BODY, MARSHAL_HALF, SPAN_HALF,
  TYRE_DEPTH, TYRE_HEIGHT, TYRE_LAT, tracksideOf,
  type Landmark, type Run, type Site, type TracksidePlan,
} from '../track/trackside';
import { FILL } from './vector';
import { SIGN_GAIN } from './lightRules';
import { mirrored, REFLECTIONS } from './nightLight';
import type { Conditions } from './weather';
import type { HeightAt } from './terrain';

/**
 * Trackside furniture in the line style, where src/track/trackside.ts puts it:
 * what tells one circuit from another at a glance and makes the road read at
 * speed. Two groups, each one black fill mesh (hidden-line removal) and one
 * set of coloured lines:
 *
 *  - TRACKSIDE: the start gantry with its lights, the chevron boards round the
 *    outside of the corners, the landmark silhouettes (and their red beacons,
 *    which show through the night)
 *  - TRACKSIDE_DETAIL: on a street circuit, catch fences, marshal posts and
 *    footbridges, all behind the barriers; the lowest quality step does not
 *    draw it (src/render/quality.ts). On an open circuit the marshal posts, the
 *    tyre walls and the footbridges stop a car: they are in TRACKSIDE, always drawn
 *
 * The plan keeps it all off the road, and what has a body here stops a car:
 * src/track/solids.ts reads the same plan and the same measures. The chevron
 * boards do not (light panels on thin posts).
 */
export const TRACKSIDE = 'trackside';
export const TRACKSIDE_DETAIL = 'trackside-detail';

type V3 = [number, number, number];
type RGB = readonly [number, number, number];
const rgb = (hex: number): RGB => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};
const WHITE = rgb(0xffffff);
/** the barriers' grey */
const GREY = rgb(0x8c8c8c);
/** the kerbs' red */
const RED = rgb(0xff3b30);
const AMBER = rgb(0xffb020);
/** far things: a little under the white of the road edges */
const PALE = rgb(0xc4c4c4);
/** sand: the crest colour of the brown mountains, lighter */
const SAND = rgb(0xcfa468);

const COLOURED = new THREE.LineBasicMaterial({ vertexColors: true });
/** the arrows of the chevron boards: reflective, they answer the headlights from further away than paint */
const SIGN = new THREE.LineBasicMaterial({ vertexColors: true });
SIGN.userData.light = { gain: SIGN_GAIN };
/** lamps that are lit: the start lights. They shine by themselves, whatever lights the rest */
const LAMP = new THREE.LineBasicMaterial({ vertexColors: true });
LAMP.userData.light = { emissive: true };
/** brightness of the reflection of the start gantry, and of its lights, on a wet road */
const GANTRY_MIRROR = 0.3;
const LAMP_MIRROR = 0.75;
/** obstruction lights: they shine by themselves, so they show through the night */
const BEACON = new THREE.LineBasicMaterial({ color: 0xff3b30 });
BEACON.userData.light = { emissive: true };

/** lines with a colour each, and the black triangles that hide what is behind them */
class Batch {
  readonly lines: number[] = [];
  readonly colors: number[] = [];
  readonly tris: number[] = [];

  line(a: V3, b: V3, c: RGB = WHITE): void {
    this.lines.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    this.colors.push(c[0], c[1], c[2], c[0], c[1], c[2]);
  }

  path(pts: V3[], c: RGB = WHITE, closed = false): void {
    for (let k = 0; k + 1 < pts.length; k++) this.line(pts[k], pts[k + 1], c);
    if (closed && pts.length > 2) this.line(pts[pts.length - 1], pts[0], c);
  }

  tri(a: V3, b: V3, c: V3): void {
    this.tris.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  }

  quad(a: V3, b: V3, c: V3, d: V3): void {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }

  /** a box between two rings of four points: its four sides and its top, filled, every edge drawn */
  box(base: V3[], top: V3[], c: RGB = WHITE): void {
    for (let k = 0; k < 4; k++) {
      const k2 = (k + 1) % 4;
      this.quad(base[k], base[k2], top[k2], top[k]);
      this.line(base[k], base[k2], c);
      this.line(top[k], top[k2], c);
      this.line(base[k], top[k], c);
    }
    this.quad(top[0], top[1], top[2], top[3]);
  }

  /** the lines alone, in a material of their own */
  strokes(material: THREE.Material): THREE.LineSegments {
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(this.lines, 3));
    lg.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    return new THREE.LineSegments(lg, material);
  }

  group(name: string): THREE.Group {
    const g = new THREE.Group();
    g.name = name;
    if (this.tris.length) {
      const fg = new THREE.BufferGeometry();
      fg.setAttribute('position', new THREE.Float32BufferAttribute(this.tris, 3));
      g.add(new THREE.Mesh(fg, FILL));
    }
    if (this.lines.length) {
      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', new THREE.Float32BufferAttribute(this.lines, 3));
      lg.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
      g.add(new THREE.LineSegments(lg, COLOURED));
    }
    return g;
  }
}

/** a point in a frame: `u` m along (ax, az), `w` m along (bx, bz), `v` m up from (x, y, z) */
type Frame = (u: number, v: number, w?: number) => V3;
const frame = (x: number, y: number, z: number, ax: number, az: number, bx: number, bz: number): Frame =>
  (u, v, w = 0) => [x + ax * u + bx * w, y + v, z + az * u + bz * w];

/** height of the beam of the start gantry and of the deck of a footbridge above the road (m) */
const BEAM = 6.3;
/** bends tighter than this (1/m): round the wider ones a cable is straight from post to post */
const CABLE_BEND = 1 / 18;
/** inside height of the barriers (src/render/trackModel.ts) */
const WALL = 1.0;

export function buildTrackside(track: Track, ground?: HeightAt, plan: TracksidePlan = tracksideOf(track), conditions: Conditions = {}): THREE.Group {
  const S = track.samples;
  const n = S.length;
  const main = new Batch();
  const detail = new Batch();
  /** what has a body: on an open circuit a car can reach it, and nothing solid may go unseen (at any quality step) */
  const bodied = track.hasWalls ? detail : main;
  /** the strokes of the reflective signs, and the lamps that are lit */
  const signs = new Batch();
  const lamps = new Batch();
  const beacons: number[] = [];
  /** the ground at (x, z), never above `y` (things stand on the ground, and reach down to it on a slope) */
  const foot = (x: number, z: number, y: number): number => (ground ? Math.min(y, ground(x, z)) : y);
  /** the ground itself: away from the road it is not at the road's height */
  const land = (x: number, z: number, y: number): number => (ground ? ground(x, z) : y);
  const walled = track.hasWalls;
  /** frame at a site: u along the road, w away from it */
  const siteFrame = (site: Site, y?: number): Frame => {
    const s = S[site.i];
    const x = s.x + s.nx * site.side * site.lat, z = s.z + s.nz * site.side * site.lat;
    return frame(x, y ?? (walled ? s.y : land(x, z, s.y)), z, s.tx, s.tz, s.nx * site.side, s.nz * site.side);
  };
  /** a leg: two uprights `half` apart along the road, from the ground to `top`, with rungs */
  const leg = (b: Batch, i: number, lat: number, half: number, top: number, c: RGB): void => {
    const s = S[i];
    const x = s.x + s.nx * lat, z = s.z + s.nz * lat;
    const P = frame(x, s.y, z, s.tx, s.tz, s.nx, s.nz);
    for (const u of [-half, half]) {
      const p = P(u, 0);
      b.line([p[0], foot(p[0], p[2], s.y), p[2]], P(u, top), c);
    }
    for (let v = 1.5; v < top - 0.5; v += 1.5) b.line(P(-half, v), P(half, v), c);
  };

  // ---- start gantry: a truss over the line, five pairs of red lights facing the grid ----
  if (plan.gantry) {
    const s = S[0];
    const { legs, from, to } = plan.gantry;
    const P = frame(s.x, s.y, s.z, s.nx, s.nz, s.tx, s.tz); // u across the road (left), w along it
    const half = GANTRY_HALF, top = BEAM + 1.2;
    for (const lat of legs) leg(main, 0, lat, half, top, WHITE);
    for (const w of [-half, half]) {
      main.line(P(from, BEAM, w), P(to, BEAM, w));
      main.line(P(from, top, w), P(to, top, w));
    }
    const bays = Math.max(4, Math.round((to - from) / 2.4));
    for (let k = 0; k <= bays; k++) {
      const u = from + ((to - from) * k) / bays;
      main.line(P(u, BEAM, -half), P(u, top, -half));
      main.line(P(u, top, -half), P(u, top, half));
      if (k < bays) {
        const u2 = from + ((to - from) * (k + 1)) / bays;
        main.line(k % 2 ? P(u, top, -half) : P(u, BEAM, -half), k % 2 ? P(u2, BEAM, -half) : P(u2, top, -half));
      }
    }
    // the lights hang under the beam, on the side the cars come from
    const w = -half - 0.05;
    for (let k = -2; k <= 2; k++) {
      const u = k * 1.15;
      const pod = [P(u - 0.36, BEAM - 1.55, w), P(u + 0.36, BEAM - 1.55, w), P(u + 0.36, BEAM - 0.1, w), P(u - 0.36, BEAM - 0.1, w)];
      main.quad(pod[0], pod[1], pod[2], pod[3]);
      main.path(pod.map((p): V3 => [p[0] - s.tx * 0.04, p[1], p[2] - s.tz * 0.04]), WHITE, true);
      for (const v of [BEAM - 1.12, BEAM - 0.5]) {
        const lamp = [P(u, v - 0.2, w - 0.05), P(u + 0.2, v, w - 0.05), P(u, v + 0.2, w - 0.05), P(u - 0.2, v, w - 0.05)];
        lamps.path(lamp, RED, true);
      }
    }
  }

  /** the gantry is all there is in the main batch so far: on a wet road it is mirrored */
  const gantryLines = main.lines.length;

  // ---- chevron boards: three arrows the way the road goes ----
  for (const site of plan.chevrons) {
    const P = siteFrame(site);
    const bottom = walled ? WALL + 0.15 : 0.55, h = 1.15;
    const face = -0.04; // the strokes a hair in front of the panel, towards the road
    main.quad(P(-CHEVRON_HALF, bottom), P(CHEVRON_HALF, bottom), P(CHEVRON_HALF, bottom + h), P(-CHEVRON_HALF, bottom + h));
    main.path([P(-CHEVRON_HALF, bottom, face), P(CHEVRON_HALF, bottom, face), P(CHEVRON_HALF, bottom + h, face), P(-CHEVRON_HALF, bottom + h, face)], WHITE, true);
    for (const uc of [-0.9, 0, 0.9]) {
      signs.path([P(uc - 0.3, bottom + h - 0.16, face), P(uc + 0.3, bottom + h / 2, face), P(uc - 0.3, bottom + 0.16, face)], RED);
    }
    if (!walled) {
      for (const u of [-1.1, 1.1]) {
        const p = P(u, 0);
        main.line([p[0], foot(p[0], p[2], p[1]), p[2]], P(u, bottom), GREY);
      }
    }
  }

  // ---- landmarks ----
  for (const l of plan.landmarks) drawLandmark(main, beacons, l, land);

  // ---- tyre walls: red and white, at the end of the run-off ----
  const runPoints = (run: Run, lat: (i: number) => number): { i: number; p: Frame }[] => {
    const out: { i: number; p: Frame }[] = [];
    for (let k = 0; k < run.count; k++) {
      const i = (run.from + k * run.step) % n;
      out.push({ i, p: siteFrame({ i, side: run.side, lat: lat(i) }) });
    }
    return out;
  };
  for (const run of plan.tyres) {
    const pts = runPoints(run, (i) => track.halfWidth(i) + TYRE_LAT);
    for (let k = 0; k + 1 < pts.length; k++) {
      const a = pts[k].p, b = pts[k + 1].p;
      const c = k % 2 ? WHITE : RED;
      const H = TYRE_HEIGHT, D = TYRE_DEPTH;
      bodied.quad(a(0, -0.6), b(0, -0.6), b(0, H), a(0, H));
      bodied.quad(a(0, H), b(0, H), b(0, H, D), a(0, H, D));
      bodied.quad(a(0, -0.6, D), b(0, -0.6, D), b(0, H, D), a(0, H, D));
      bodied.line(a(0, H), b(0, H), c);
      bodied.line(a(0, H, D), b(0, H, D), c);
      bodied.line(a(0, H / 2), b(0, H / 2), c);
      bodied.line(a(0, 0), a(0, H), c);
    }
    // the ends are closed
    for (const [end, c] of [[pts[0].p, RED], [pts[pts.length - 1].p, WHITE]] as const) {
      bodied.quad(end(0, -0.6), end(0, -0.6, TYRE_DEPTH), end(0, TYRE_HEIGHT, TYRE_DEPTH), end(0, TYRE_HEIGHT));
      // (the bank may slope from front to back: the far upright goes down to its own ground)
      const [fx, fy, fz] = end(0, 0), [bx, , bz] = end(0, 0, TYRE_DEPTH);
      const back = Math.min(TYRE_HEIGHT, land(bx, bz, fy) - fy);
      bodied.path([[fx, fy, fz], end(0, TYRE_HEIGHT), end(0, TYRE_HEIGHT, TYRE_DEPTH), end(0, back, TYRE_DEPTH)], c);
    }
  }

  // ---- catch fences on the barriers: posts leaning over the road, two cables ----
  if (plan.fences.length) {
    const boards = brakeBoards(track).map((b) => ({ i: track.indexAtS(b.s), side: b.side }));
    /** a brake board stands right behind the barrier here: no cable across its figures */
    const atBoard = (i: number, side: number): boolean =>
      boards.some((b) => b.side === side && Math.min((i - b.i + n) % n, (b.i - i + n) % n) <= 2);
    for (const run of plan.fences) {
      const pts = runPoints(run, (i) => track.wallOffset(i) + FENCE_LAT);
      for (let k = 0; k < pts.length; k++) {
        const a = pts[k].p;
        const gap = atBoard(pts[k].i, run.side);
        if (k % 2 === 0 && !gap) {
          detail.line(a(0, WALL), a(0, 3.3), GREY);
          detail.line(a(0, 3.3), a(0, 3.7, -FENCE_LAT), GREY);
        }
        if (k + 1 >= pts.length || gap || atBoard(pts[k + 1].i, run.side)) continue;
        const b = pts[k + 1].p;
        // round a tight bend the cables follow the barrier: straight from post to post they would cut over the road
        const mid = (pts[k].i + (run.step >> 1)) % n;
        const via = Math.abs(S[mid].k) > CABLE_BEND ? [a, siteFrame({ i: mid, side: run.side, lat: track.wallOffset(mid) + FENCE_LAT }), b] : [a, b];
        for (const v of [3.3, 2.45]) detail.path(via.map((p) => p(0, v)), GREY);
      }
    }
  }

  // ---- marshal posts: a cabin with a light panel towards the cars ----
  for (const site of plan.marshals) {
    const s = S[site.i];
    const P = siteFrame(site);
    const [U, W] = MARSHAL_HALF, H = 2.3;
    const ring = (v: number, sink = false): V3[] => [[-U, -W], [U, -W], [U, W], [-U, W]].map(([u, w]): V3 => {
      const p = P(u, v, w);
      return sink ? [p[0], foot(p[0], p[2], p[1]), p[2]] : p;
    });
    // the floor is above the barrier on a street circuit, so the marshals see over it
    const floor = walled ? 0 : 0.3;
    bodied.box(ring(floor, true), ring(floor + H), WHITE);
    // the opening towards the road
    bodied.path([P(-0.7, floor + 1.1, -W - 0.04), P(0.7, floor + 1.1, -W - 0.04), P(0.7, floor + 2.0, -W - 0.04), P(-0.7, floor + 2.0, -W - 0.04)], GREY, true);
    // light panel on a pole at the corner the cars come to first, facing them
    const pole = P(-U, floor + H, -W), tip = P(-U, floor + H + 1.5, -W);
    bodied.line(pole, tip, GREY);
    const L = frame(tip[0], tip[1], tip[2], s.nx, s.nz, s.tx, s.tz);
    const panel = [L(-0.4, -0.75, -0.05), L(0.4, -0.75, -0.05), L(0.4, 0.05, -0.05), L(-0.4, 0.05, -0.05)];
    bodied.quad(panel[0], panel[1], panel[2], panel[3]);
    bodied.path(panel.map((p): V3 => [p[0] - s.tx * 0.04, p[1], p[2] - s.tz * 0.04]), AMBER, true);
    bodied.line(L(-0.2, -0.35, -0.1), L(0.2, -0.35, -0.1), AMBER);
  }

  // ---- footbridges over the long straights ----
  for (const sp of plan.spans) {
    const s = S[sp.i];
    const lat = sp.lat;
    const P = frame(s.x, s.y, s.z, s.nx, s.nz, s.tx, s.tz); // u across the road, w along it
    const half = SPAN_HALF, rail = BEAM + 1.25, roof = BEAM + 2.9;
    for (const side of [1, -1]) leg(bodied, sp.i, side * lat, half, BEAM, WHITE);
    for (const w of [-half, half]) {
      // the side of the deck is solid: what is behind does not show through the walkway
      bodied.quad(P(-lat, BEAM, w), P(lat, BEAM, w), P(lat, rail, w), P(-lat, rail, w));
      bodied.line(P(-lat, BEAM, w), P(lat, BEAM, w));
      bodied.line(P(-lat, rail, w), P(lat, rail, w));
    }
    bodied.quad(P(-lat, BEAM, -half), P(lat, BEAM, -half), P(lat, BEAM, half), P(-lat, BEAM, half));
    const bays = Math.max(4, Math.round((2 * lat) / 3.2));
    for (let k = 0; k <= bays; k++) {
      const u = -lat + (2 * lat * k) / bays;
      for (const w of [-half, half]) bodied.line(P(u, BEAM, w), P(u, k % 2 ? rail : roof, w), k % 2 ? WHITE : GREY);
      if (k % 2 === 0) bodied.line(P(u, roof, -half), P(u, roof, half), GREY);
    }
    bodied.line(P(-lat, roof, -half), P(lat, roof, -half), GREY);
    bodied.line(P(-lat, roof, half), P(lat, roof, half), GREY);
  }

  const g = new THREE.Group();
  const mg = main.group(TRACKSIDE);
  if (beacons.length) {
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(beacons, 3));
    mg.add(new THREE.LineSegments(bg, BEACON));
  }
  if (signs.lines.length) mg.add(signs.strokes(SIGN));
  if (plan.gantry) mg.add(lamps.strokes(LAMP));
  if (conditions.wet && plan.gantry) {
    // the gantry stands over the road: its truss and its lights show in the water under it
    const roadY = S[0].y;
    const mirror = (b: Batch, count: number, src: THREE.LineBasicMaterial, level: number, night: boolean): void => {
      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', new THREE.Float32BufferAttribute(b.lines.slice(0, count), 3));
      lg.setAttribute('color', new THREE.Float32BufferAttribute(b.colors.slice(0, count), 3));
      lg.setAttribute('mirrorY', new THREE.Float32BufferAttribute(new Array<number>(count / 3).fill(roadY), 1));
      const o = new THREE.LineSegments(lg, mirrored(src, { night, mirror: 'attribute', mirrorLevel: level, mirrorFade: 9 }));
      o.name = REFLECTIONS;
      o.renderOrder = 20;
      mg.add(o);
    };
    mirror(main, gantryLines, COLOURED, GANTRY_MIRROR, !!conditions.night);
    mirror(lamps, lamps.lines.length, LAMP, LAMP_MIRROR, false);
  }
  g.add(mg, detail.group(TRACKSIDE_DETAIL));
  return g;
}

/** a red light on top of something tall */
function beacon(out: number[], p: V3): void {
  out.push(p[0], p[1], p[2], p[0], p[1] + 1.4, p[2]);
}

/**
 * One landmark silhouette, standing on the ground at its place and facing
 * `yaw`. All generic shapes: none is a copy of a real building.
 */
function drawLandmark(b: Batch, beacons: number[], l: Landmark, land: (x: number, z: number, y: number) => number): void {
  const fx = Math.sin(l.yaw), fz = Math.cos(l.yaw); // the way it faces
  const rx = fz, rz = -fx; // its right
  const at = (u: number, w: number): [number, number] => [l.x + rx * u + fx * w, l.z + rz * u + fz * w];
  /** the ground under (u, w) */
  const gy = (u: number, w: number): number => {
    const [x, z] = at(u, w);
    return land(x, z, l.y);
  };
  const y0 = gy(0, 0);
  const P: Frame = frame(l.x, y0, l.z, rx, rz, fx, fz);
  /** a foot of something as high as its middle: down to the ground where that is lower */
  const G = (u: number, w: number): V3 => {
    const [x, z] = at(u, w);
    return [x, Math.min(y0, gy(u, w)), z];
  };
  const rect = (hu: number, hw: number, v: number, cu = 0, cw = 0): V3[] =>
    [[-hu, -hw], [hu, -hw], [hu, hw], [-hu, hw]].map(([u, w]) => P(cu + u, v, cw + w));
  const rectG = (hu: number, hw: number, cu = 0, cw = 0): V3[] =>
    [[-hu, -hw], [hu, -hw], [hu, hw], [-hu, hw]].map(([u, w]) => G(cu + u, cw + w));
  const vary = l.vary;

  switch (l.kind) {
    case 'tower': {
      // a control tower: a shaft, a cab that flares out, a mast
      const h = 38 + vary * 14;
      const shaft = LANDMARK_BODY.tower;
      b.box(rectG(shaft, shaft), rect(shaft, shaft, h), PALE);
      for (let v = 10; v < h - 2; v += 10) b.path(rect(shaft, shaft, v), PALE, true);
      b.box(rect(4, 4, h), rect(6.5, 6.5, h + 5), PALE);
      b.box(rect(6.5, 6.5, h + 5), rect(6, 6, h + 8), PALE);
      b.line(P(0, h + 8), P(0, h + 17), PALE);
      beacon(beacons, P(0, h + 17));
      break;
    }
    case 'hotel': {
      // a slab block on a low podium, a line every other floor
      const h = 44 + vary * 30, hu = 20, hw = 7;
      const [pu, pw] = LANDMARK_BODY.hotel;
      b.box(rectG(pu, pw), rect(pu, pw, 6), PALE);
      b.box(rect(hu, hw, 6), rect(hu, hw, h), PALE);
      for (let v = 12; v < h - 3; v += 6) {
        b.line(P(-hu, v, hw), P(hu, v, hw), GREY);
        b.line(P(hu, v, -hw), P(hu, v, hw), GREY);
        b.line(P(-hu, v, -hw), P(-hu, v, hw), GREY);
      }
      b.box(rect(4, 3, h, -8), rect(4, 3, h + 4, -8), PALE);
      beacon(beacons, P(-8, h + 4));
      break;
    }
    case 'hangar': {
      // arched hangars side by side, doors towards the road
      const { half, depth, pitch } = LANDMARK_BODY.hangar;
      const count = hangarCount(vary), rise = 11;
      for (let k = 0; k < count; k++) {
        const cu = (k - (count - 1) / 2) * pitch;
        const arch = (w: number): V3[] => {
          const pts: V3[] = [];
          for (let a = 0; a <= 8; a++) {
            const t = (a / 8) * Math.PI;
            const u = cu - Math.cos(t) * half;
            pts.push(a === 0 || a === 8 ? G(u, w) : P(u, 2 + Math.sin(t) * (rise - 2), w));
          }
          return pts;
        };
        const front = arch(depth), back = arch(-depth);
        b.path(front, PALE);
        b.path(back, PALE);
        for (let a = 0; a < 8; a++) {
          b.quad(back[a], back[a + 1], front[a + 1], front[a]);
          if (a % 2 === 0 && a > 0) b.line(back[a], front[a], GREY);
          // the end walls, as fans from the middle of the floor line
          b.tri(G(cu, depth), front[a], front[a + 1]);
          b.tri(G(cu, -depth), back[a], back[a + 1]);
        }
        b.line(front[0], back[0], PALE);
        b.line(front[8], back[8], PALE);
        b.path([G(cu - 6, depth + 0.1), P(cu - 6, 7, depth + 0.1), P(cu + 6, 7, depth + 0.1), G(cu + 6, depth + 0.1)], GREY);
      }
      break;
    }
    case 'dome': {
      // a dome of bars on a low drum
      const r = LANDMARK_BODY.dome, drum = 4, M = 12, K = 4;
      const pt = (m: number, k: number): V3 => {
        const a = (m / M) * Math.PI * 2, e = (Math.max(0, k) / K) * (Math.PI / 2);
        const u = Math.cos(a) * Math.cos(e) * r, w = Math.sin(a) * Math.cos(e) * r;
        return k < 0 ? G(u, w) : P(u, drum + Math.sin(e) * r * 0.8, w);
      };
      for (let m = 0; m < M; m++) {
        b.quad(pt(m, -1), pt(m + 1, -1), pt(m + 1, 0), pt(m, 0));
        b.line(pt(m, -1), pt(m, 0), PALE);
        for (let k = 0; k < K; k++) {
          b.quad(pt(m, k), pt(m + 1, k), pt(m + 1, k + 1), pt(m, k + 1));
          b.line(pt(m, k), pt(m + 1, k), k ? GREY : PALE);
          b.line(pt(m, k), pt(m, k + 1), m % 2 ? GREY : PALE);
          if (k < K - 1) b.line(pt(m, k), pt(m + 1, k + 1), GREY);
        }
      }
      break;
    }
    case 'wheel': {
      // an observation wheel: rim, spokes, cabins, an A-frame each side of the hub
      const r = 29, hub = r + 5, N = 24;
      const rim = (k: number, rr = r): V3 => {
        const a = (k / N) * Math.PI * 2 + vary;
        return P(Math.cos(a) * rr, hub + Math.sin(a) * rr, 0);
      };
      for (let k = 0; k < N; k++) {
        b.line(rim(k), rim(k + 1), PALE);
        if (k % 2 === 0) {
          b.line(P(0, hub, 0), rim(k), GREY);
          const c = rim(k, r + 0.2);
          b.line(c, [c[0], c[1] - 1.8, c[2]], PALE);
        }
      }
      const [fu, fw] = LANDMARK_BODY.wheel;
      for (const w of [-fw, fw]) {
        b.line(G(-fu, w), P(0, hub, w), PALE);
        b.line(G(fu, w), P(0, hub, w), PALE);
      }
      b.line(P(0, hub, -fw), P(0, hub, fw), PALE);
      beacon(beacons, P(0, hub + r));
      break;
    }
    case 'cranes': {
      // harbour cranes in a row: a portal, a jib out over the quay, stays from the apex
      const { at: portals, half: hu, depth: hw } = LANDMARK_BODY.cranes;
      for (const cu of portals) {
        const top = 22 + ((cu + 19) % 7);
        const base = rectG(hu, hw, cu), up = rect(hu, hw, top, cu);
        for (let k = 0; k < 4; k++) {
          b.line(base[k], up[k], PALE);
          b.line(up[k], up[(k + 1) % 4], PALE);
        }
        b.line(base[0], up[1], GREY);
        b.line(base[3], up[2], GREY);
        const apex = P(cu, top + 13, 0), nose = P(cu, top + 2, 15), tail = P(cu, top + 2, -11);
        b.line(tail, nose, PALE);
        b.line(P(cu, top, 0), apex, PALE);
        b.line(apex, nose, GREY);
        b.line(apex, tail, GREY);
        b.line(P(cu, top + 2, 11), P(cu, top - 7, 11), GREY);
        beacon(beacons, apex);
      }
      break;
    }
    case 'mast': {
      // a lattice mast held by guy wires
      const h = 70 + vary * 20;
      const corner = (k: number, v: number): V3 => {
        const a = (k / 3) * Math.PI * 2, rr = LANDMARK_BODY.mast - (2.0 * v) / h;
        return v === 0 ? G(Math.cos(a) * rr, Math.sin(a) * rr) : P(Math.cos(a) * rr, v, Math.sin(a) * rr);
      };
      for (let k = 0; k < 3; k++) {
        b.line(corner(k, 0), corner(k, h), PALE);
        for (let v = 10; v <= h; v += 10) {
          b.line(corner(k, v), corner(k + 1, v), GREY);
          b.line(corner(k, v - 10), corner(k + 1, v), GREY);
        }
        const a = (k / 3) * Math.PI * 2 + 0.5;
        b.line(G(Math.cos(a) * 18, Math.sin(a) * 18), P(0, h * 0.72, 0), GREY);
      }
      beacon(beacons, P(0, h));
      beacon(beacons, P(0, h * 0.5, 2.2));
      break;
    }
    case 'turbines': {
      // wind turbines: a tapering tower, three blades
      const { at: towers, half: foot } = LANDMARK_BODY.turbines;
      towers.forEach(([cu, cw], t) => {
        const h = 58 + t * 4, r = 25;
        b.line(G(cu - foot, cw), P(cu - 0.6, h, cw), PALE);
        b.line(G(cu + foot, cw), P(cu + 0.6, h, cw), PALE);
        b.line(P(cu, h, cw - 2), P(cu, h, cw + 3), PALE);
        for (let k = 0; k < 3; k++) {
          const a = vary * 2 + t * 0.7 + (k / 3) * Math.PI * 2;
          const tip = P(cu + Math.cos(a) * r, h + Math.sin(a) * r, cw + 3);
          const belly = P(cu + Math.cos(a + 0.12) * r * 0.3, h + Math.sin(a + 0.12) * r * 0.3, cw + 3);
          b.path([P(cu, h, cw + 3), belly, tip], PALE);
          b.line(P(cu, h, cw + 3), tip, PALE);
        }
        beacon(beacons, P(cu, h + 0.6, cw));
      });
      break;
    }
    case 'dunes': {
      // sand dunes: crests with a slip face, drawn in sand; they lie on the ground as it is, also where it rises
      const onGround = (u: number, w: number): V3 => { const [x, z] = at(u, w); return [x, gy(u, w), z]; };
      LANDMARK_BODY.dunes.forEach(([cu, cw, half, low], m) => {
        const h = m === 1 ? low + vary * 4 : low;
        const N = 10;
        const crest: V3[] = [], front: V3[] = [], back: V3[] = [];
        for (let k = 0; k <= N; k++) {
          const t = k / N, u = cu + (t * 2 - 1) * half;
          const { bell, crest: ridge, front: near, back: far } = duneSection(t);
          const g = onGround(u, cw + ridge);
          crest.push([g[0], g[1] + bell * h, g[2]]);
          front.push(onGround(u, cw + near));
          back.push(onGround(u, cw + far));
        }
        b.path(crest, SAND);
        for (let k = 0; k < N; k++) {
          b.quad(front[k], front[k + 1], crest[k + 1], crest[k]);
          b.quad(back[k], back[k + 1], crest[k + 1], crest[k]);
          if (k > 0 && k % 2 === 0) b.line(crest[k], front[k], SAND);
        }
        b.path(back, SAND);
      });
      break;
    }
  }
}
