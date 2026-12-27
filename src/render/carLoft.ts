import * as THREE from 'three';
import type { Car } from '../physics/car';
import { FILL, LINE, vectorSolid } from './vector';
import { allWings, bodyOffset, type CarShape } from './carShape';
import { CarLamps, type LampOutlines, type LampQuads } from './carLights';
import { lineBody, lineWheel, type LineBody } from './lineCar';
import type { LineModel } from './lineModel';
import { bonnetSeat, clipSegments, clipSurface, type BonnetSeat } from './bonnetView';
import { mirrored, REFLECTIONS } from './nightLight';

/**
 * Lofted car (prototype, ?modello): the body is built from cross-sections
 * along its length instead of extruding the side outline across the width.
 *
 *  - heights from the car's real side silhouette (body + greenhouse)
 *  - plan view tapered towards nose and tail (rounder on sports cars, squarer
 *    on muscle and rally cars); sections with rounded sills, tumblehome and
 *    a greenhouse narrower than the shoulders
 *  - wheel arches cut over each wheel, fenders raised where the wheel is
 *    taller than the body (open-wheel cars keep their wheels in the open)
 *  - lines: beltline, sills (they trace the arches), window frames and
 *    pillars, nose/tail outlines, lamps and grille, plus the silhouette seen
 *    from the camera, recomputed every frame (a black body on a black
 *    background shows only through its lines)
 *  - round wheels: 24-sided tyres with rim and five spokes
 *
 * A car with a line model (`lines`, src/render/lineModel.ts) is drawn from
 * that instead of its silhouette: body, lamps and wheels are its own, and
 * everything else here (pose, ghost, reflection, lights) is the same.
 *
 * Same frame and API as CarModel: faces +z, origin = centre of mass on the
 * ground; update(car) poses it, refresh(camera) redraws the silhouettes.
 */

const STATIONS = 64;
/** least brightness of a car's lines at night, whatever lights them */
const CAR_NIGHT_FLOOR = 0.42;
/**
 * The front of a car in the bonnet view is never brighter than this: its lines crowd at the edge of the nose, and a
 * white car would glow over the road by day. At night less, and whatever the headlights do: the middle of the nose is
 * ahead of the lamps, and with their light on it a green or a pale one glowed brighter than the road. Under the least
 * light of the night (CAR_NIGHT_FLOOR) this stays below the 0.1 at which the glow begins (src/race/stage.ts).
 */
const FRONT_LIGHT = 0.65;
const FRONT_LIGHT_NIGHT = 0.23;
/**
 * In the bonnet view the front leans on its springs by about this much at most, up, down or to a side (radians). The eye
 * follows the road and not the springs: when a car leaps over a crest its nose would fall out of the picture for
 * half a second, or come up over the road. Small movements (braking, a bend) are shown nearly as they are.
 */
export const FRONT_LEAN = 0.07;
/** how much the headlights point down (tangent of the angle) */
const BEAM_DIP = 0.012;

type P2 = [number, number];

/** lowest and highest point of a closed outline on the vertical line x = u */
function envelope(poly: P2[], u: number): { lo: number; hi: number } | null {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % poly.length];
    if ((u < Math.min(x0, x1)) || (u > Math.max(x0, x1)) || x0 === x1) continue;
    const y = y0 + ((u - x0) / (x1 - x0)) * (y1 - y0);
    lo = Math.min(lo, y); hi = Math.max(hi, y);
  }
  return lo <= hi ? { lo, hi } : null;
}

/** a mesh whose outline, as seen from a point, is drawn as lines */
export class SilhouetteMesh {
  readonly mesh: THREE.Mesh;
  readonly lines: THREE.LineSegments;
  private edges: Int32Array; // a, b, f1, f2
  private normals: Float32Array; // per face
  private centers: Float32Array; // per face
  private pos: Float32Array;
  private out: Float32Array;
  private tmp = new THREE.Vector3();

  /** true on a ghost: dashed lines need their distances after each redraw */
  dashed = false;
  /** distance along the outline, for dashed lines: allocated once, on the first dashed redraw */
  private dist: THREE.BufferAttribute | null = null;

  /** the colour of each edge drawn, when the surface has more than one */
  private hues: THREE.BufferAttribute | null = null;

  /** `tint`: a colour per vertex of the surface, for an outline of several colours (the material must use vertex colours) */
  constructor(geom: THREE.BufferGeometry, lineMat: THREE.Material = LINE, readonly tint: Float32Array | null = null, convex = tint !== null) {
    this.mesh = new THREE.Mesh(geom, FILL);
    const pos = (this.pos = geom.attributes.position.array as Float32Array);
    const idx = geom.index!.array;
    const faces = idx.length / 3;
    this.normals = new Float32Array(faces * 3);
    this.centers = new Float32Array(faces * 3);
    // merge by position: sections share vertices only by value. Each vertex is
    // named once (the place it is at, to a tenth of a millimetre) and an edge
    // is the pair of its ends' names: text is built per vertex, not six times per face
    const places = new Map<string, number>();
    const count = pos.length / 3;
    const place = new Int32Array(count);
    for (let v = 0; v < count; v++) {
      const key = `${pos[v * 3].toFixed(4)},${pos[v * 3 + 1].toFixed(4)},${pos[v * 3 + 2].toFixed(4)}`;
      let id = places.get(key);
      if (id === undefined) { id = places.size; places.set(key, id); }
      place[v] = id;
    }
    const map = new Map<number, number[]>();
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    const ab = new THREE.Vector3(), ac = new THREE.Vector3(), n = new THREE.Vector3();
    const ends = [0, 0, 0, 0];
    for (let f = 0; f < faces; f++) {
      const i0 = idx[f * 3], i1 = idx[f * 3 + 1], i2 = idx[f * 3 + 2];
      a.fromArray(pos, i0 * 3); b.fromArray(pos, i1 * 3); c.fromArray(pos, i2 * 3);
      n.copy(ab.subVectors(b, a)).cross(ac.subVectors(c, a));
      if (n.lengthSq() > 0) n.normalize();
      n.toArray(this.normals, f * 3);
      this.centers[f * 3] = (a.x + b.x + c.x) / 3; this.centers[f * 3 + 1] = (a.y + b.y + c.y) / 3; this.centers[f * 3 + 2] = (a.z + b.z + c.z) / 3;
      ends[0] = i0; ends[1] = i1; ends[2] = i2; ends[3] = i0;
      for (let k = 0; k < 3; k++) {
        const p = ends[k], q = ends[k + 1];
        const lo = Math.min(place[p], place[q]), hi = Math.max(place[p], place[q]);
        const key = lo * count + hi;
        const e = map.get(key);
        if (e) e.push(f); else map.set(key, [p, q, f]);
      }
    }
    const list: number[] = [];
    for (const e of map.values()) {
      if (e.length < 4) continue;
      if (convex) {
        // the outline of a solid never runs along an inward fold: one that seems to is the ripple of a low-poly surface
        const f = e[2] * 3, g = e[3] * 3, N = this.normals, C = this.centers;
        const x = C[g] - C[f], y = C[g + 1] - C[f + 1], z = C[g + 2] - C[f + 2];
        if (N[f] * x + N[f + 1] * y + N[f + 2] * z > 0.12 * Math.hypot(x, y, z)) continue;
      }
      list.push(e[0], e[1], e[2], e[3]);
    }
    this.edges = Int32Array.from(list);
    this.out = new Float32Array((list.length / 4) * 6);
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(this.out, 3).setUsage(THREE.DynamicDrawUsage));
    if (tint) {
      this.hues = new THREE.BufferAttribute(new Float32Array(this.out.length), 3).setUsage(THREE.DynamicDrawUsage);
      lg.setAttribute('color', this.hues);
    }
    lg.setDrawRange(0, 0);
    this.lines = new THREE.LineSegments(lg, lineMat);
    this.lines.frustumCulled = false;
  }

  /** redraw the outline as seen from `eye` (world space) */
  refresh(eye: THREE.Vector3): void {
    // the lines, not the mesh: they share parent and transform, and on a ghost
    // the mesh is taken out of the scene (its matrix would be the identity)
    const local = this.lines.worldToLocal(this.tmp.copy(eye));
    const n = this.normals, c = this.centers, e = this.edges, p = this.pos, o = this.out;
    const g = this.lines.geometry;
    let dist: Float32Array | null = null;
    if (this.dashed) {
      if (!this.dist) {
        this.dist = new THREE.BufferAttribute(new Float32Array(o.length / 3), 1).setUsage(THREE.DynamicDrawUsage);
        g.setAttribute('lineDistance', this.dist);
      }
      dist = this.dist.array as Float32Array;
    }
    const tint = this.tint, hue = this.hues ? this.hues.array as Float32Array : null;
    let k = 0, run = 0;
    for (let i = 0; i < e.length; i += 4) {
      const f1 = e[i + 2] * 3, f2 = e[i + 3] * 3;
      const s1 = n[f1] * (local.x - c[f1]) + n[f1 + 1] * (local.y - c[f1 + 1]) + n[f1 + 2] * (local.z - c[f1 + 2]) > 0;
      const s2 = n[f2] * (local.x - c[f2]) + n[f2 + 1] * (local.y - c[f2 + 1]) + n[f2 + 2] * (local.z - c[f2 + 2]) > 0;
      if (s1 === s2) continue;
      const a = e[i] * 3, b = e[i + 1] * 3;
      if (dist) {
        // running length along the drawn segments (what computeLineDistances
        // would give, without a new array and a new GPU buffer every frame)
        const v = k / 3;
        dist[v] = run;
        run += Math.hypot(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]);
        dist[v + 1] = run;
      }
      if (tint && hue) for (let c = 0; c < 3; c++) hue[k + c] = hue[k + 3 + c] = tint[a + c];
      o[k++] = p[a]; o[k++] = p[a + 1]; o[k++] = p[a + 2];
      o[k++] = p[b]; o[k++] = p[b + 1]; o[k++] = p[b + 2];
    }
    g.setDrawRange(0, k / 3);
    // upload only what is drawn (a few hundred edges of the thousands in the buffer)
    if (k === 0) return;
    const attr = g.attributes.position as THREE.BufferAttribute;
    attr.clearUpdateRanges();
    attr.addUpdateRange(0, k);
    attr.needsUpdate = true;
    if (this.hues) {
      this.hues.clearUpdateRanges();
      this.hues.addUpdateRange(0, k);
      this.hues.needsUpdate = true;
    }
    if (this.dist) {
      this.dist.clearUpdateRanges();
      this.dist.addUpdateRange(0, k / 3);
      this.dist.needsUpdate = true;
    }
  }
}

/** the lofted body: fill mesh + silhouette + feature lines, in body coordinates */
function buildBody(shape: CarShape, wheels: { u: number; r: number }[], lineMat: THREE.Material): { sil: SilhouetteMesh; features: THREE.LineSegments; lamps: LampQuads } {
  const prof = shape.profile as P2[];
  const cab = shape.cabin?.profile as P2[] | undefined;
  const W = shape.width / 2;
  const cabW = shape.cabin ? shape.cabin.width / 2 : W * 0.7;
  const xs = prof.map((p) => p[0]);
  const u0 = Math.min(...xs), u1 = Math.max(...xs), uc = (u0 + u1) / 2, half = (u1 - u0) / 2;
  // plan shape: superellipse exponent (higher = squarer nose and tail)
  const pe = shape.style === 'muscle' || shape.style === 'rally' ? 6 : shape.style === 'classic' ? 3.5 : 3;
  const plan = (u: number) => W * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(u - uc) / half), pe)), 1 / pe);

  const rings: P2[][] = []; // per station: right side points 0..9 (x, y)
  const us: number[] = [];
  const cabinAt: boolean[] = [];
  const K = 10;
  for (let s = 0; s < STATIONS; s++) {
    const t = s / (STATIONS - 1);
    const u = u0 + 0.004 + t * (u1 - u0 - 0.008);
    const env = envelope(prof, u) ?? { lo: 0.25, hi: 0.5 };
    // hi = the deck (bonnet, boot) in the middle; hiS = the shoulder on the sides
    let lo = env.lo;
    const hi = env.hi;
    let hiS = hi;
    if (!shape.openWheel) {
      // fenders: where the wheel would poke above the deck, only the sides rise
      // over it, blending in with a cosine over 1.6 radii (no steps, no humps
      // across the bonnet)
      for (const w of wheels) {
        const need = 2 * w.r + 0.05 - hi;
        const f = Math.abs(u - w.u) / (w.r * 1.1 * 1.6);
        if (need > 0 && f < 1) hiS = Math.max(hiS, hi + need * 0.5 * (1 + Math.cos(Math.PI * f)));
      }
      // wheel arches: a round cut in the side above each wheel
      for (const w of wheels) {
        const R = w.r * 1.1, d = u - w.u;
        if (Math.abs(d) < R) lo = Math.max(lo, Math.min(w.r + Math.sqrt(R * R - d * d), hiS - 0.06));
      }
    }
    const h = Math.max(0.05, hiS - lo);
    const hw = Math.max(0.12, plan(u));
    const cEnv = cab ? envelope(cab, u) : null;
    const hasCab = !!cEnv && cEnv.hi > hi + 0.03;
    const top = hasCab ? cEnv!.hi : hi + 0.015 * W;
    const gx = hasCab ? Math.min(cabW, hw * 0.82) : hw * 0.6;
    const crown = 0.03 * W;
    rings.push([
      [0, lo], [hw * 0.86, lo], [hw * 0.985, lo + 0.13 * h], [hw, lo + 0.42 * h], [hw * 0.97, lo + 0.78 * h],
      [hw * 0.87, hiS], [gx, hi + 0.01], [gx * 0.8, top], [gx * 0.38, top + crown * 0.7], [0, top + crown],
    ]);
    us.push(u);
    cabinAt.push(hasCab);
  }

  // vertices: each ring = right side 0..9 then left side 8..1 (18 points)
  const RING = 2 * K - 2;
  const verts: number[] = [];
  const ringPt = (s: number, j: number): [number, number, number] => {
    const r = rings[s];
    const [x, y] = j < K ? r[j] : r[2 * K - 2 - j];
    // model: x = left; the right side is −x
    return [j < K ? -x : x, y, us[s]];
  };
  for (let s = 0; s < STATIONS; s++) for (let j = 0; j < RING; j++) verts.push(...ringPt(s, j));
  const idx: number[] = [];
  for (let s = 0; s < STATIONS - 1; s++) {
    for (let j = 0; j < RING; j++) {
      const a = s * RING + j, b = s * RING + ((j + 1) % RING), c = (s + 1) * RING + j, d = (s + 1) * RING + ((j + 1) % RING);
      idx.push(a, c, b, b, c, d);
    }
  }
  // end caps: fan from the centre of the first / last ring
  for (const [s, flip] of [[0, true], [STATIONS - 1, false]] as const) {
    const ctr = verts.length / 3;
    let cx = 0, cy = 0;
    for (let j = 0; j < RING; j++) { cy += ringPt(s, j)[1]; }
    cy /= RING;
    verts.push(cx, cy, us[s]);
    for (let j = 0; j < RING; j++) {
      const a = s * RING + j, b = s * RING + ((j + 1) % RING);
      if (flip) idx.push(ctr, a, b); else idx.push(ctr, b, a);
    }
    void cx;
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geom.setIndex(idx);

  // ---- feature lines ----
  const L: number[] = [];
  const seg = (p: number[], q: number[]) => L.push(p[0], p[1], p[2], q[0], q[1], q[2]);
  const along = (j: number, from = 0, to = STATIONS - 1, only?: (s: number) => boolean) => {
    for (let s = from; s < to; s++) if (!only || (only(s) && only(s + 1))) seg(ringPt(s, j), ringPt(s + 1, j));
  };
  for (const side of [0, 1]) {
    const J = (j: number) => (side === 0 ? j : 2 * K - 2 - j);
    along(J(5)); // beltline / shoulder
    along(J(2)); // sill: traces the wheel arches
    along(J(6), 0, STATIONS - 1, (s) => cabinAt[s]); // window bottom
    along(J(7), 0, STATIONS - 1, (s) => cabinAt[s]); // roof edge
  }
  // window frames: pillars at the ends and in the middle of the greenhouse
  const cabS = cabinAt.map((c, s) => (c ? s : -1)).filter((s) => s >= 0);
  if (cabS.length > 2) {
    const first = cabS[0], last = cabS[cabS.length - 1], mid = Math.round((first + last) / 2 + (last - first) * 0.1);
    for (const s of [first, mid, last]) {
      for (const j of [6, 2 * K - 2 - 6]) seg(ringPt(s, j), ringPt(s, j === 6 ? 7 : 2 * K - 2 - 7));
    }
    // windscreen and rear window: across the roof at both ends, and their base
    for (const s of [first, last]) {
      for (let j = 6; j < 2 * K - 2 - 6; j++) seg(ringPt(s, j), ringPt(s, j + 1));
    }
  }
  // nose and tail outlines
  for (const s of [0, STATIONS - 1]) for (let j = 0; j < RING; j++) seg(ringPt(s, j), ringPt(s, (j + 1) % RING));
  // headlights on the front corners, tail lights on the rear corners
  // (the lenses are drawn by CarLamps, in their own colours: here only where they are)
  const lamp = (s0: number, s1: number, j0: number, j1: number): [number, number, number][][] =>
    [0, 1].map((side) => {
      const J = (j: number) => (side === 0 ? j : 2 * K - 2 - j);
      return [ringPt(s0, J(j0)), ringPt(s0, J(j1)), ringPt(s1, J(j1)), ringPt(s1, J(j0))];
    });
  const lamps: LampQuads = { head: lamp(STATIONS - 4, STATIONS - 2, 4, 5), tail: lamp(1, 2, 3, 4) };
  // grille: a slot low on the nose
  const nose = rings[STATIONS - 1], zN = us[STATIONS - 1] + 0.005;
  const gy0 = nose[1][1] + 0.12 * (nose[5][1] - nose[1][1]), gy1 = nose[1][1] + 0.4 * (nose[5][1] - nose[1][1]), gx0 = nose[3][0] * 0.55;
  seg([-gx0, gy0, zN], [gx0, gy0, zN]); seg([gx0, gy0, zN], [gx0, gy1, zN]); seg([gx0, gy1, zN], [-gx0, gy1, zN]); seg([-gx0, gy1, zN], [-gx0, gy0, zN]);

  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.Float32BufferAttribute(L, 3));
  return { sil: new SilhouetteMesh(geom, lineMat), features: new THREE.LineSegments(fg, lineMat), lamps };
}

/** a round wheel: tyre (silhouette) + both sidewall circles, rim and spokes */
function buildWheel(r: number, width: number, tyreMat: THREE.Material, rimMat: THREE.Material): { group: THREE.Group; sil: SilhouetteMesh; walls: THREE.LineSegments } {
  const g = new THREE.CylinderGeometry(r, r, width, 24, 1, false);
  g.rotateZ(Math.PI / 2);
  const sil = new SilhouetteMesh(g, tyreMat);
  const T: number[] = []; // tyre: sidewall circles
  const L: number[] = []; // rim, hub, spokes
  const circle = (x: number, rr: number, n = 24, out = L) => {
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
      out.push(x, Math.cos(a0) * rr, Math.sin(a0) * rr, x, Math.cos(a1) * rr, Math.sin(a1) * rr);
    }
  };
  for (const side of [-1, 1]) {
    const x = (side * width) / 2;
    circle(x, r, 24, T);
    circle(x * 1.01, r * 0.64);
    circle(x * 1.01, r * 0.14, 8);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      L.push(x * 1.01, Math.cos(a) * r * 0.14, Math.sin(a) * r * 0.14, x * 1.01, Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62);
    }
  }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(L, 3));
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.Float32BufferAttribute(T, 3));
  const group = new THREE.Group();
  const walls = new THREE.LineSegments(tg, tyreMat);
  group.add(sil.mesh, sil.lines, walls, new THREE.LineSegments(lg, rimMat));
  return { group, sil, walls };
}

export class LoftCarModel {
  readonly root = new THREE.Group();
  private body = new THREE.Group();
  private pivots: THREE.Object3D[] = [];
  private spinners: THREE.Object3D[] = [];
  private radii: number[] = [];
  private sils: SilhouetteMesh[] = [];
  /** the side walls of the tyres (what of a wheel shows in its reflection) */
  private tyreWalls: THREE.LineSegments[] = [];
  /** wheels of a second rear axle, drawn only (6x6): `like` = the physics' own rear wheel, `along` = how far on the way from it to the front one (0..1) */
  private extra: { pivot: THREE.Object3D; spin: THREE.Object3D; r: number; along: number; like: number }[] = [];
  /** height of the road under the four wheels (reused: no allocation while driving) */
  private readonly level = [0, 0, 0, 0];
  /** the body itself (not what is attached to it, like the headlight beams) */
  private shell!: THREE.Group;
  /** the outline of the body, and the surface it is taken from */
  private skin!: SilhouetteMesh;
  /** what is drawn of the car from the bonnet view: its body ahead of the camera (made the first time it is needed) */
  private front: { group: THREE.Group; sil: SilhouetteMesh } | null = null;
  /** holds the front, turned from the body's own attitude to the one shown in the bonnet view (FRONT_LEAN) */
  private readonly frontHold = new THREE.Group();
  private readonly lean = { euler: new THREE.Euler(), turn: new THREE.Quaternion() };
  /** where the bonnet camera stands, along the car from the centre of mass */
  private seat: BonnetSeat | null = null;
  /** how the drawing tells where the bonnet ends */
  private readonly screen: Parameters<typeof bonnetSeat>[1];
  /** the outlines of the headlamps, to draw them unlit on the wings in the bonnet view */
  private readonly lenses: LampOutlines['head'];
  /** a single-seater: its front wheels are in the open */
  private readonly openWheel: boolean;
  /** colour of the car's own paint (white without one) */
  private readonly paint: THREE.Color;
  private readonly night: boolean;
  /** line colours: body in the car's colour, tyres grey, rims light grey */
  private bodyMat: THREE.LineBasicMaterial;
  private tyreMat: THREE.LineBasicMaterial;
  private rimMat: THREE.LineBasicMaterial;
  /** a car all in white: its wheels as white as the rest. They have materials of their own, dimmed in the bonnet view */
  private readonly whiteWheels: THREE.LineBasicMaterial[] = [];
  /** the lenses: tail, brake, reverse and head lamps (src/render/carLights.ts) */
  readonly lamps: CarLamps;
  /** the plane of the road under the car, for its reflection: xyz = normal, w = −normal·point */
  private mirrorPlane: { value: THREE.Vector4 } | null = null;

  /** a car with a line model: how many of its lines a camera this far away sees */
  private detail: { lines: THREE.LineSegments; shown: LineBody['shown'] } | null = null;
  private readonly at = new THREE.Vector3();

  constructor(car: Car, shape: CarShape, opts: { color?: number; night?: boolean; lines?: LineModel | null } = {}) {
    const p = car.p;
    const color = opts.color ?? 0xffffff;
    this.bodyMat = new THREE.LineBasicMaterial({ color });
    this.tyreMat = new THREE.LineBasicMaterial({ color: opts.color === undefined ? 0xffffff : 0x6a6a6a });
    this.rimMat = new THREE.LineBasicMaterial({ color: opts.color === undefined ? 0xffffff : 0x9a9a9a });
    // at night a car is never darker than this, whatever lights it: it must stay readable (src/render/nightLight.ts)
    for (const m of [this.bodyMat, this.tyreMat, this.rimMat]) m.userData.light = { floor: CAR_NIGHT_FLOOR };
    const dz = bodyOffset(p.a, p.b);
    const ws = shape.wheels ?? { rF: p.wheelRadius, rR: p.wheelRadius, wF: 0.24, wR: 0.24 };
    // wheel centres in body coordinates (for the arches)
    const axles = car.wheels.filter((w, i) => i % 2 === 0 && (w.front || !shape.hideRearAxle)).map((w) => ({ u: w.x - dz, r: w.front ? ws.rF : ws.rR }));
    for (const u of shape.extraAxles ?? []) axles.push({ u, r: ws.rR });
    const paint = opts.color === undefined ? undefined : new THREE.Color(opts.color);
    const model = opts.lines ?? null;
    this.openWheel = !!shape.openWheel;
    this.paint = paint ?? new THREE.Color(0xffffff);
    this.night = !!opts.night;
    this.lenses = model?.lamps.head ?? [];
    this.screen = {
      open: this.openWheel,
      height: shape.height,
      ...(model ? { glass: model.lines.filter((l) => l.tone === 'glass').map((l) => l.points) } : shape.cabin ? { screen: Math.max(...shape.cabin.profile.map(([u]) => u)) } : {}),
    };
    /** many colours in one set of lines: the colour is in the vertices */
    const inkMat = model ? new THREE.LineBasicMaterial({ vertexColors: true }) : null;
    if (inkMat) inkMat.userData.light = { floor: CAR_NIGHT_FLOOR };
    let wheelMat = inkMat;
    if (!paint && this.openWheel) {
      if (inkMat) this.whiteWheels.push((wheelMat = inkMat.clone()));
      this.whiteWheels.push(this.tyreMat, this.rimMat);
    }
    const bodyGroup = (this.shell = new THREE.Group());
    bodyGroup.position.z = dz;
    if (model && inkMat) {
      const b = lineBody(model, paint);
      const sil = new SilhouetteMesh(b.surface, inkMat, b.tint);
      const lines = new THREE.LineSegments(b.lines, inkMat);
      this.lamps = new CarLamps(model.lamps, !!opts.night);
      this.detail = { lines, shown: b.shown };
      bodyGroup.add(sil.mesh, sil.lines, lines, this.lamps.object);
      this.sils.push((this.skin = sil));
    } else {
      const { sil, features, lamps } = buildBody(shape, axles, this.bodyMat);
      this.lamps = new CarLamps(lamps, !!opts.night);
      bodyGroup.add(sil.mesh, sil.lines, features, this.lamps.object);
      this.sils.push((this.skin = sil));
      this.addExtruded(bodyGroup, shape);
    }
    // the extruded parts and wings take the body colour too
    bodyGroup.traverse((o) => { if (o instanceof THREE.LineSegments && o.material === LINE) o.material = this.bodyMat; });
    this.body.add(bodyGroup);
    this.root.add(this.body);

    /** the wheels of a line model: a tyre of its own shape and its rim, in one set of lines */
    const drawnWheel = (r: number, width: number): ReturnType<typeof buildWheel> => {
      const g = lineWheel(model!.wheel, r, width, !!paint);
      const sil = new SilhouetteMesh(g.surface, this.tyreMat);
      const walls = new THREE.LineSegments(g.lines, wheelMat!);
      const group = new THREE.Group();
      group.add(sil.mesh, sil.lines, walls);
      return { group, sil, walls };
    };
    for (const w of car.wheels) {
      const r = w.front ? ws.rF : ws.rR;
      const pivot = new THREE.Group();
      pivot.position.set(w.y, r, w.x);
      const spin = new THREE.Group();
      const width = w.front ? ws.wF : ws.wR;
      // an axle that is only in the physics (6x6) is an empty pivot: nothing to draw, or to show by mistake
      if (w.front || !shape.hideRearAxle) {
        const wh = model ? drawnWheel(r, width) : buildWheel(r, width, this.tyreMat, this.rimMat);
        spin.add(wh.group);
        this.sils.push(wh.sil);
        this.tyreWalls.push(wh.walls);
      }
      pivot.add(spin);
      this.root.add(pivot);
      this.spinners.push(spin);
      this.pivots.push(pivot);
      this.radii.push(r);
    }
    // visual-only axles (6x6), on the ground at rest
    for (const u of shape.extraAxles ?? []) {
      for (const side of [1, -1]) {
        const pivot = new THREE.Group();
        pivot.position.set((side * p.trackWidth) / 2, ws.rR, u + dz);
        const spin = new THREE.Group();
        const wh = model ? drawnWheel(ws.rR, ws.wR) : buildWheel(ws.rR, ws.wR, this.tyreMat, this.rimMat);
        spin.add(wh.group);
        pivot.add(spin);
        this.sils.push(wh.sil);
        this.tyreWalls.push(wh.walls);
        this.root.add(pivot);
        const like = car.wheels.findIndex((w) => !w.front && Math.sign(w.y) === side);
        this.extra.push({ pivot, spin, r: ws.rR, along: (u + dz - car.wheels[like].x) / (car.wheels[like - 2].x - car.wheels[like].x), like });
      }
    }
  }

  /** parts that are not the greenhouse (sidepods, scoops, roll hoops) and wings stay extruded */
  private addExtruded(bodyGroup: THREE.Group, shape: CarShape): void {
    for (const part of shape.parts ?? []) {
      if (part === shape.cabin) continue;
      const sh = new THREE.Shape(part.profile.map(([u, v]) => new THREE.Vector2(u, v)));
      const g = new THREE.ExtrudeGeometry(sh, { depth: part.width, bevelEnabled: false });
      g.rotateY(-Math.PI / 2);
      g.translate(part.width / 2, 0, 0);
      bodyGroup.add(vectorSolid(g, 20));
    }
    for (const w of allWings(shape)) {
      const wingGeom = new THREE.BoxGeometry(w.width, 0.04, w.chord);
      wingGeom.translate(0, w.y, w.z);
      bodyGroup.add(vectorSolid(wingGeom, 20));
      // endplates
      for (const side of [-1, 1]) {
        const ep = new THREE.BoxGeometry(0.02, 0.22, w.chord * 1.1);
        ep.translate((side * w.width) / 2, w.y - 0.08, w.z);
        bodyGroup.add(vectorSolid(ep, 20));
      }
    }
  }

  attach(o: THREE.Object3D): void {
    this.body.add(o);
  }

  /** height of the road under the car, as it is drawn */
  get groundY(): number {
    return this.body.position.y;
  }

  /**
   * The car's reflection on a wet road: its lines again (body, lamps, tyre
   * walls), drawn mirrored under the road plane by their material. Returns
   * the objects, all named REFLECTIONS.
   */
  addReflection(night: boolean): THREE.Object3D[] {
    const plane = (this.mirrorPlane = { value: new THREE.Vector4(0, 1, 0, 0) });
    const twins = new Map<THREE.Material, THREE.Material>();
    const twin = (src: THREE.Material): THREE.Material => {
      let m = twins.get(src);
      if (!m) {
        const lamp = src === this.lamps.object.material;
        m = mirrored(src as THREE.LineBasicMaterial, lamp
          ? { mirror: plane, mirrorLevel: 0.7, mirrorFade: 2.2 }
          : { night, floor: CAR_NIGHT_FLOOR, mirror: plane, mirrorLevel: 0.18 });
        twins.set(src, m);
      }
      return m;
    };
    const sources: THREE.LineSegments[] = [];
    this.shell.traverse((o) => { if (o instanceof THREE.LineSegments) sources.push(o); });
    for (const tyre of this.tyreWalls) sources.push(tyre);
    return sources.map((src) => {
      const o = new THREE.LineSegments(src.geometry, twin(src.material as THREE.Material));
      o.name = REFLECTIONS;
      o.frustumCulled = false;
      o.renderOrder = 20; // after the road, which marks where it shows
      src.parent!.add(o);
      return o;
    });
  }

  /** where the bonnet camera stands on this car (src/render/bonnetView.ts), along it from the centre of mass */
  get bonnet(): BonnetSeat {
    if (!this.seat) {
      const g = this.skin.mesh.geometry;
      const s = bonnetSeat({ pos: g.attributes.position.array, index: g.index!.array }, this.screen);
      this.seat = { ...s, cut: s.cut + this.shell.position.z, z: s.z + this.shell.position.z };
    }
    return this.seat;
  }

  /**
   * The part of the body ahead of the bonnet camera: the same surfaces and
   * the same lines, cut at the base of the windscreen. The lamps are only
   * outlines here: lit, a hand's breadth under the eye, they would dazzle.
   */
  private buildFront(): { group: THREE.Group; sil: SilhouetteMesh } {
    const cut = this.bonnet.cut - this.shell.position.z;
    const { r, g: green, b: blue } = this.paint;
    const most = this.night ? FRONT_LIGHT_NIGHT : FRONT_LIGHT;
    /** a set of colours, each no brighter than the front may be */
    const soft = (c: ArrayLike<number>): Float32Array => {
      const out = Float32Array.from(c);
      for (let i = 0; i < out.length; i += 3) {
        const k = Math.min(1, most / (0.2126 * out[i] + 0.7152 * out[i + 1] + 0.0722 * out[i + 2] || 1));
        for (let n = 0; n < 3; n++) out[i + n] *= k;
      }
      return out;
    };
    const ink = this.skin.lines.material as THREE.LineBasicMaterial;
    // its own material: at night it keeps one light, and the colour of the plain drawing is held in it
    const frontInk = new THREE.LineBasicMaterial({ vertexColors: ink.vertexColors });
    if (!ink.vertexColors) frontInk.color.fromArray(soft(ink.color.toArray()));
    if (this.night) frontInk.color.multiplyScalar(CAR_NIGHT_FLOOR);
    frontInk.userData.light = { emissive: true };
    const pos: number[] = [], color: number[] = [], solid: { pos: number[]; index: number[] } = { pos: [], index: [] };
    const add = (p: ArrayLike<number>, c: ArrayLike<number> | null): void => {
      const s = clipSegments(p, cut, c);
      for (const v of s.pos) pos.push(v);
      for (const v of s.color) color.push(v);
    };
    this.shell.traverse((o) => {
      if (o === this.skin.mesh || o === this.skin.lines || o === this.lamps.object || o.name === REFLECTIONS) return;
      if (o instanceof THREE.LineSegments) {
        add(o.geometry.attributes.position.array, ink.vertexColors ? o.geometry.attributes.color.array : null);
      } else if (o instanceof THREE.Mesh) {
        // the extruded parts of the old shape: a scoop, a wing
        const p = o.geometry.attributes.position.array as ArrayLike<number>;
        const s = clipSurface({ pos: p, index: o.geometry.index?.array ?? Array.from({ length: p.length / 3 }, (_, i) => i) }, cut);
        const base = solid.pos.length / 3;
        for (const v of s.pos) solid.pos.push(v);
        for (const i of s.index) solid.index.push(base + i);
      }
    });
    if (ink.vertexColors) for (const q of this.lenses) q.forEach((p, k) => add([...p, ...q[(k + 1) % q.length]], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5]));

    const geometry = (p: number[], index?: number[]): THREE.BufferGeometry => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      if (index) g.setIndex(index);
      return g;
    };
    const g = this.skin.mesh.geometry;
    const s = clipSurface({ pos: g.attributes.position.array, index: g.index!.array }, cut, this.skin.tint);
    // behind the cut, where the eye of some cars can see: black, under the line of the edge, as under a windscreen
    add(s.rim, ink.vertexColors ? Array.from({ length: s.rim.length / 3 }, () => [r / 2, green / 2, blue / 2]).flat() : null);
    const back = this.bonnet.z - this.shell.position.z - 0.3;
    for (let i = 0; i < s.rim.length; i += 6) {
      const base = solid.pos.length / 3, [ax, ay, az, bx, by, bz] = s.rim.slice(i, i + 6);
      solid.pos.push(ax, ay, az, bx, by, bz, ax, ay, back, bx, by, back);
      solid.index.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
    const sil = new SilhouetteMesh(geometry(s.pos, s.index), frontInk, this.skin.tint ? soft(s.tint) : null);
    const lines = new THREE.LineSegments(geometry(pos), frontInk);
    if (ink.vertexColors) lines.geometry.setAttribute('color', new THREE.BufferAttribute(soft(color), 3));
    const group = new THREE.Group();
    group.add(sil.mesh, sil.lines, lines);
    group.add(new THREE.Mesh(geometry(solid.pos, solid.index), FILL));
    // around the camera: always in the picture
    for (const o of group.children) o.frustumCulled = false;
    group.position.copy(this.shell.position);
    this.frontHold.add(group);
    this.body.add(this.frontHold);
    return { group, sil };
  }

  /**
   * Draw the whole car, or (false) only what is seen of it from the bonnet
   * view, where the camera is inside the body and the rest would black out
   * the road: the bonnet and the wings, and the front wheels of a
   * single-seater. What is attached to the car (headlight beams) stays.
   */
  setShellVisible(v: boolean): void {
    this.shell.visible = v;
    this.pivots.forEach((p, i) => { p.visible = v || (this.openWheel && i < 2); });
    for (const e of this.extra) e.pivot.visible = v;
    if (!v && !this.front) this.front = this.buildFront();
    if (this.front) this.front.group.visible = !v;
    // the wheels of a single-seater are under the eye too: where every car is drawn in white they would glow
    for (const m of this.whiteWheels) m.color.setScalar(v ? 1 : this.night ? FRONT_LIGHT_NIGHT : FRONT_LIGHT);
  }

  /** only the front of the car is drawn, for the bonnet view (setShellVisible) */
  get frontVisible(): boolean {
    return this.front !== null && this.front.group.visible;
  }

  /** the car itself is drawn, whole (setShellVisible) */
  get shellVisible(): boolean {
    return this.shell.visible;
  }

  /** stand the wheels on the road: its height under each of the four of the physics */
  private standOn(ground: ArrayLike<number>): void {
    for (let i = 0; i < this.pivots.length; i++) this.pivots[i].position.y = ground[i] + this.radii[i];
    // an axle of the drawing alone is on the line of the road from the front wheel of its side to the physics' rear one
    for (const e of this.extra) e.pivot.position.y = ground[e.like] + (ground[e.like - 2] - ground[e.like]) * e.along + e.r;
  }

  /**
   * Turn this model into a ghost: no black fill (you see through it) and
   * dashed white lines.
   */
  makeGhost(dashSize = 0.18, gapSize = 0.14): this {
    const dashed = new THREE.LineDashedMaterial({ color: 0xffffff, dashSize, gapSize });
    dashed.userData.light = { floor: CAR_NIGHT_FLOOR };
    const toRemove: THREE.Object3D[] = [];
    this.root.traverse((o) => {
      if (o instanceof THREE.Mesh) toRemove.push(o);
      if (o instanceof THREE.LineSegments) {
        o.material = dashed;
        o.computeLineDistances();
      }
    });
    for (const o of toRemove) o.parent?.remove(o);
    for (const s of this.sils) s.dashed = true;
    return this;
  }

  /**
   * Place the model from a recorded pose (ghost and replay playback).
   * `ground`: the road under the four wheels; without it they stand level
   * with the middle of the car, which on a slope is not where the road is.
   */
  updatePose(
    pose: { x: number; y: number; z: number; h: number; p: number; r: number; steer?: number; wheel?: number; ground?: ArrayLike<number> },
    _wheelRadius?: number,
  ): void {
    this.root.position.set(pose.x, 0, pose.z);
    this.root.rotation.y = pose.h;
    this.body.position.y = pose.y;
    this.body.rotation.x = -pose.p;
    this.body.rotation.z = pose.r;
    this.standOn(pose.ground ?? this.level.fill(pose.y));
    if (pose.steer !== undefined) for (let i = 0; i < 2; i++) this.pivots[i].rotation.y = pose.steer;
    if (pose.wheel !== undefined) {
      for (const sp of this.spinners) sp.rotation.x = pose.wheel;
      for (const e of this.extra) e.spin.rotation.x = pose.wheel;
    }
  }

  update(car: Car): void {
    this.root.position.set(car.x, 0, car.z);
    this.root.rotation.y = car.heading;
    const VIS = 1.5;
    this.body.position.y = car.bodyY;
    this.body.rotation.x = -(car.pitch + (VIS - 1) * car.bodyPitch);
    this.body.rotation.z = car.roll + (VIS - 1) * car.bodyRoll;
    // the front seen from the bonnet: the same, with what the springs add to the slope of the road kept in check
    const soft = (a: number): number => FRONT_LEAN * Math.tanh(a / FRONT_LEAN);
    this.lean.euler.set(-(car.pitch - car.bodyPitch + soft(VIS * car.bodyPitch)), 0, car.roll - car.bodyRoll + soft(VIS * car.bodyRoll));
    this.frontHold.quaternion.copy(this.body.quaternion).invert().multiply(this.lean.turn.setFromEuler(this.lean.euler));
    car.wheels.forEach((w, i) => {
      this.level[i] = w.ground;
      this.pivots[i].rotation.y = w.steer;
      this.spinners[i].rotation.x = w.angle;
    });
    this.standOn(this.level);
    for (const e of this.extra) e.spin.rotation.x = car.wheels[e.like].angle;
  }

  /** where the headlights are and the way they point, in the world (after refresh): `out` = x, y, z, dx, dy, dz */
  beam(out: Float32Array | number[]): void {
    const e = this.body.matrixWorld.elements;
    const z = this.lamps.frontZ + this.shell.position.z, y = this.lamps.headY;
    out[0] = e[4] * y + e[8] * z + e[12];
    out[1] = e[5] * y + e[9] * z + e[13];
    out[2] = e[6] * y + e[10] * z + e[14];
    // dipped: the beams point a little down from the car's own axis
    const dx = e[8] - e[4] * BEAM_DIP, dy = e[9] - e[5] * BEAM_DIP, dz = e[10] - e[6] * BEAM_DIP;
    const len = Math.hypot(dx, dy, dz) || 1;
    out[3] = dx / len; out[4] = dy / len; out[5] = dz / len;
  }

  /**
   * Redraw the silhouettes for this camera (call after update, before rendering).
   * `nearer`: a camera with a longer lens sees the car as if from this share of the distance.
   */
  refresh(eye: THREE.Vector3, nearer = 1): void {
    this.root.updateMatrixWorld(true);
    for (const s of this.sils) s.refresh(eye);
    if (this.frontVisible) this.front!.sil.refresh(eye);
    if (this.detail) this.detail.lines.geometry.setDrawRange(0, this.detail.shown(this.at.setFromMatrixPosition(this.root.matrixWorld).distanceTo(eye) * nearer));
    if (this.mirrorPlane) {
      // the road under the car: through the body's origin (on the ground), square to its up axis
      const e = this.body.matrixWorld.elements;
      const len = Math.hypot(e[4], e[5], e[6]) || 1;
      const nx = e[4] / len, ny = e[5] / len, nz = e[6] / len;
      this.mirrorPlane.value.set(nx, ny, nz, -(nx * e[12] + ny * e[13] + nz * e[14]));
    }
  }
}
