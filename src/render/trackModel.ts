import * as THREE from 'three';
import type { Track } from '../track/track';
import { FILL, segments } from './vector';
import { buildMonacoScenery, isMonacoSea } from './monacoScenery';
import { buildTerrainSteps } from './terrain';
import { runNow, type Steps } from '../util/steps';
import { buildBrakeBoards } from './brakeBoards';
import { type BridgeSpan, bridgeSpans, buildBridges, onBridge, overAir } from './bridge';
import { TUNNEL_FLOOR, TUNNEL_WALL_GAP, type CorridorOptions } from './groundCut';
import { hiddenRoad, lookOf, MOUNTAIN_BROWN, showsHiddenRoad, type ElevationLook, type ElevationStyle } from './elevation';
import { scenerySteps } from '../track/scenery';
import { solidsOf } from '../track/solids';
import { roadGap } from '../track/trackside';
import { type TwinRoads, twinRoads } from '../track/twinRoads';
import { buildMonzaScenerySteps } from './monzaScenery';
import { buildCircuitScenery } from './circuitScenery';
import { buildTrackside } from './trackside';
import { mirrored, REFLECTIONS, roadFill } from './nightLight';
import { RAIL_LINES, railFaces } from './rails';
import { POST_LINE } from './surfaceColors';
import type { Conditions } from './weather';
import { PAINT_FLOOR, PAINT_GAIN } from './lightRules';


/** kerb blocks: red, white, green (linear RGB for vertex colours) */
const KERB_COLORS: [number, number, number][] = [0xff3b30, 0xffffff, 0x2fd35a].map((h) => {
  const c = new THREE.Color(h);
  return [c.r, c.g, c.b];
});
/**
 * The paint on the road (edges, centre line, kerbs): white like every line by
 * day; at night it answers the headlights better than bare things do and is
 * never quite lost in the dark, as road paint is made to (src/render/nightLight.ts).
 */
const ROAD_PAINT = new THREE.LineBasicMaterial({ color: 0xffffff });
ROAD_PAINT.userData.light = { gain: PAINT_GAIN, floor: PAINT_FLOOR };
const KERB_PAINT = new THREE.LineBasicMaterial({ vertexColors: true });
KERB_PAINT.userData.light = { gain: PAINT_GAIN, floor: PAINT_FLOOR };
/** a tunnel has its own lamps: at night its lines are as bright as by day (src/render/nightLight.ts) */
const TUNNEL_LINE = new THREE.LineBasicMaterial({ color: 0xffffff });
TUNNEL_LINE.userData.light = { emissive: true };
/** marker posts: grey, apart from the white road edges */
const POST_LINES = new THREE.LineBasicMaterial({ color: POST_LINE });

type V3 = [number, number, number];

/** name of the asphalt mesh in the track model (the road under the open sky) */
export const ROAD_SURFACE = 'road';
/** name of the asphalt mesh of the stretches under a tunnel roof: they stay dry */
export const ROAD_COVERED = 'road-covered';
/** brightness of the reflection of the barriers on a wet road */
const BARRIER_MIRROR = 0.3;
/** name of the x-ray road object in the track model (scene.getObjectByName) */
export const HIDDEN_ROAD = 'hidden-road';
/** name of a tunnel: its first child is the fill of the tube, then its lines */
export const TUNNEL = 'tunnel';
/** userData mark of the groups of what stands beside or over the road, which from high above can come in front of it (./aboveView) */
export const TALL = 'tall';
const tall = <T extends THREE.Object3D>(g: T): T => { g.userData[TALL] = true; return g; };
/** the asphalt of a bridge in the ROAD_SURFACE mesh (its userData.decks): the vertices it takes, and the samples of the lap that cross there */
export interface Deck { lower: number; upper: number; ranges: [from: number, count: number][] }
/** inside height of a tunnel above the road (m): the top of its cross-section */
const TUNNEL_HEIGHT = 6.2;

/** the marker posts of an open circuit: from the edge of their road, and no nearer than this to any other (m) */
const POST_LAT = 5, POST_CLEAR = 4.5;

/**
 * The road and its barriers, piece by piece (piece i: from sample i to i + 1),
 * where two stretches are twins (src/track/twinRoads.ts): first the twins as
 * they are seen from one of them, then the rest of the lap, then the twins as
 * seen from the other. A range of the buffers draws either view.
 */
class Pieces {
  readonly twins: TwinRoads | null;
  private readonly passes: { view: number; pieces: number[] }[];

  constructor(track: Track) {
    const n = track.samples.length;
    const t = (this.twins = twinRoads(track));
    const all = Array.from({ length: n }, (_, i) => i);
    const twin = (i: number): boolean => t !== null && (t.of[i] > 0 || t.of[(i + 1) % n] > 0);
    this.passes = t
      ? [{ view: 1, pieces: all.filter(twin) }, { view: 0, pieces: all.filter((i) => !twin(i)) }, { view: 2, pieces: all.filter(twin) }]
      : [{ view: 0, pieces: all }];
  }

  /** `draw(i, lat)` for every piece; `lat(k, side, want)`: how far to a side sample k goes in this view. Then marks `size()` (vertices so far) after each pass */
  each(draw: (i: number, lat: (k: number, side: number, want: number) => number) => void, size: () => number): number[] {
    const t = this.twins;
    return this.passes.map(({ view, pieces }) => {
      const lat = (k: number, side: number, want: number): number => {
        if (!t || !view) return want;
        const j = k % t.of.length;
        return t.of[j] && t.of[j] !== view ? Math.min(want, t.room[2 * j + (side > 0 ? 0 : 1)]) : want;
      };
      for (const i of pieces) draw(i, lat);
      return size();
    });
  }

  /** `o` was filled by each(), which gave `ends`: TwinView can switch it */
  mark(o: THREE.Mesh | THREE.LineSegments, ends: number[]): void {
    if (!this.twins) return;
    o.userData.twins = ends;
    o.geometry.setDrawRange(0, ends[1]);
  }
}

/** no car goes this far in one drawn frame (m) */
const JUMP = 25;

/** draws the twin roads of a street circuit as they are for the car (src/track/twinRoads.ts) */
export class TwinView {
  private readonly twins: TwinRoads | null;
  private readonly parts: (THREE.Mesh | THREE.LineSegments)[] = [];
  private hint = -1;
  private view = 1;
  private x = NaN;
  private z = NaN;

  constructor(private readonly track: Track, model: THREE.Object3D) {
    this.twins = twinRoads(track);
    if (this.twins) model.traverse((o) => { if (o.userData.twins) this.parts.push(o as THREE.Mesh); });
  }

  /** once per drawn frame: where the car on show is */
  at(x: number, z: number): void {
    if (!this.twins) return;
    // followed along the road: side by side the other centreline can be the nearer one. Not after a jump (R, a replay
    // moved to another moment), when only the place counts
    if (!(Math.hypot(x - this.x, z - this.z) < JUMP)) this.hint = -1;
    this.x = x; this.z = z;
    this.hint = this.track.closest(x, z, this.hint).index;
    const on = this.twins.of[this.hint];
    if (!on || on === this.view) return;
    this.view = on;
    for (const o of this.parts) {
      const [first, rest, all] = o.userData.twins as number[];
      if (on === 1) o.geometry.setDrawRange(0, rest);
      else o.geometry.setDrawRange(first, all - first);
    }
  }
}

/**
 * Tells whether a moving point (the camera) is inside a tunnel: over a stretch
 * of road marked as tunnel, between its walls and below its roof. For what
 * must not be seen from in there: rain, the x-ray of the hidden road.
 * Keeps the last road sample as a hint, so each call is a short local search.
 */
export class CoverProbe {
  private hint = -1;
  private readonly any: boolean;

  constructor(private readonly track: Track) {
    this.any = !!track.data.tunnels?.length;
  }

  at(x: number, y: number, z: number): boolean {
    if (!this.any) return false;
    const t = this.track;
    const q = t.closest(x, z, this.hint);
    this.hint = q.index;
    if (!t.inTunnel(t.samples[q.index].s)) return false;
    if (Math.abs(q.lateral) > t.wallOffset(q.index) + 0.5) return false;
    const dy = y - t.samples[q.index].y;
    return dy > -1 && dy < TUNNEL_HEIGHT;
  }
}

/** Builds all static line geometry of a track (heights included). */
export function buildTrackModel(track: Track, style: ElevationStyle | ElevationLook = 'nero', conditions: Conditions = {}): THREE.Group {
  return runNow(buildTrackModelSteps(track, style, conditions));
}

/**
 * buildTrackModel a piece at a time (src/util/steps.ts), into `g`: a group
 * already in a scene shows each part as it is added. The parts it names, in
 * the order they are built: "road" (lines, kerbs, asphalt, barriers, tunnels),
 * the terrain ("landscape", "ground", "cut", then "terrain" when it is
 * drawn), "scenery", "trackside" and "horizon".
 */
export function* buildTrackModelSteps(
  track: Track,
  style: ElevationStyle | ElevationLook = 'nero',
  conditions: Conditions = {},
  g: THREE.Group = new THREE.Group(),
): Steps<THREE.Group> {
  const S = track.samples;
  const n = S.length;
  const lift = 0.02;
  const at = (i: number, lat: number, up = 0): V3 => {
    const s = S[((i % n) + n) % n];
    return [s.x + s.nx * lat, s.y + up + lift, s.z + s.nz * lat];
  };
  /** point on the road edge of sample i (side ±1), `extra` metres further out */
  const edge = (i: number, side: number, extra = 0, up = 0): V3 => at(i, side * (track.halfWidth(i) + extra), up);

  const edges: number[] = [];
  const dashes: number[] = [];
  const kerbs: number[] = [];
  const kerbColors: number[] = [];
  const kerbFill: number[] = [];
  const kerbFillColors: number[] = [];
  const posts: number[] = [];
  // where the lap passes over itself the upper road is a bridge
  const spans = track.hasWalls ? [] : bridgeSpans(track);
  const pieces = new Pieces(track);
  const edgeEnds = pieces.each((i, lat) => {
    for (const side of [1, -1]) {
      const a = track.halfWidth(i), b = track.halfWidth(i + 1);
      // (behind the barrier of its twin the road has no edge)
      if (lat(i, side, a) < a || lat(i + 1, side, b) < b) continue;
      edges.push(...edge(i, side), ...edge(i + 1, side));
    }
  }, () => edges.length / 3);

  for (let i = 0; i < n; i++) {
    // dashed centerline: 4 m on, 8 m off (samples every 2 m)
    if (i % 6 < 2) dashes.push(...at(i, 0), ...at(i + 1, 0));
    // kerbs on corners
    if (Math.abs(S[i].k) > 1 / 90) {
      for (const side of [1, -1]) {
        const out = i % 2 === 0 ? track.kerbWidth : 0;
        kerbs.push(...edge(i, side), ...edge(i + 1, side, out));
        // red, white and green blocks, 4 m each
        const c = KERB_COLORS[Math.floor(i / 2) % KERB_COLORS.length];
        kerbColors.push(...c, ...c);
        // and a solid block of the same colour, just outside the road edge
        const p0 = edge(i, side, 0, 0.015), p1 = edge(i + 1, side, 0, 0.015);
        const q0 = edge(i, side, track.kerbWidth, 0.015), q1 = edge(i + 1, side, track.kerbWidth, 0.015);
        kerbFill.push(...p0, ...p1, ...q1, ...p0, ...q1, ...q0);
        for (let v = 0; v < 6; v++) kerbFillColors.push(c[0] * 0.55, c[1] * 0.55, c[2] * 0.55);
      }
    }
    // marker posts every 20 m (open tracks only — street circuits have barriers)
    // (none beside a bridge: they would stand in the air)
    if (!track.hasWalls && i % 10 === 0 && !onBridge(spans, i, n)) {
      for (const side of [1, -1]) {
        const foot = edge(i, side, POST_LAT, -lift);
        // (not where another stretch of the lap runs close by)
        if (roadGap(track, foot[0], foot[2], POST_LAT) > POST_CLEAR) posts.push(...foot, ...edge(i, side, POST_LAT, 1.2));
      }
    }
  }
  const kerbGeom = new THREE.BufferGeometry();
  kerbGeom.setAttribute('position', new THREE.Float32BufferAttribute(kerbs, 3));
  kerbGeom.setAttribute('color', new THREE.Float32BufferAttribute(kerbColors, 3));
  const edgeLines = segments(edges), dashLines = segments(dashes);
  edgeLines.material = dashLines.material = ROAD_PAINT;
  pieces.mark(edgeLines, edgeEnds);
  g.add(edgeLines, dashLines, new THREE.LineSegments(kerbGeom, KERB_PAINT));
  if (kerbFill.length) {
    const kf = new THREE.BufferGeometry();
    kf.setAttribute('position', new THREE.Float32BufferAttribute(kerbFill, 3));
    kf.setAttribute('color', new THREE.Float32BufferAttribute(kerbFillColors, 3));
    g.add(new THREE.Mesh(kf, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })));
  }
  if (showsHiddenRoad(style)) {
    const hidden = hiddenRoad(edges);
    hidden.name = HIDDEN_ROAD;
    pieces.mark(hidden, edgeEnds);
    // under a roof you only see the tunnel: no x-ray of the rest of the circuit on its walls
    if (track.data.tunnels?.length) {
      const cover = new CoverProbe(track);
      const hide = (hidden.material as THREE.ShaderMaterial).uniforms.uHide;
      hidden.onBeforeRender = (_r, _s, camera) => {
        const p = camera.position;
        hide.value = cover.at(p.x, p.y, p.z) ? 1 : 0;
      };
    }
    g.add(hidden);
  }
  if (posts.length) { const pl = segments(posts); pl.material = POST_LINES; g.add(pl); }
  g.add(...buildRoadSurface(track, spans, pieces, conditions));

  if (track.hasWalls) g.add(buildBarriers(track, at, pieces, conditions));
  for (const [a, b] of track.data.tunnels ?? []) g.add(buildTunnel(track, at, a, b));

  g.add(buildStartLine(track));
  g.add(tall(buildBrakeBoards(track)));
  yield 'road';

  // bounds
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const s of S) {
    minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
    minZ = Math.min(minZ, s.z); maxZ = Math.max(maxZ, s.z);
  }
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;

  const bounds = { minX, maxX, minZ, maxZ };
  // the ground is cut along the road; not under a bridge, and in a tunnel along its floor
  const floors = tunnelFloors(track);
  const corridor: CorridorOptions = { open: (i) => overAir(spans, i, n), tunnel: (i) => floors[i] === 1 };
  if (track.data.scenery === 'monaco') {
    // ground: shoulders under the road, hills rising inland, sea level on the sea side
    const terrain = yield* buildTerrainSteps(track, bounds, {
      isSea: (q) => isMonacoSea(track, q, 10),
      inlandRise: 0.2,
      inlandMax: 80,
      contourStep: 20,
      style,
      corridor,
    });
    g.add(terrain.group);
    yield 'terrain';
    g.add(tall(buildMonacoScenery(track, bounds)));
    yield 'scenery';
    g.add(tall(buildTrackside(track, terrain.heightAt, undefined, conditions)));
  } else if (track.data.scenery === 'monza') {
    // park: ground follows the gentle slope of the circuit, sparse contours every 5 m
    const terrain = yield* buildTerrainSteps(track, bounds, { contourStep: 5, style, corridor });
    g.add(terrain.group);
    yield 'terrain';
    g.add(tall(yield* buildMonzaScenerySteps(track, terrain.heightAt, conditions)));
    yield 'scenery';
    g.add(tall(buildTrackside(track, terrain.heightAt, undefined, conditions)));
  } else {
    const terrain = yield* buildTerrainSteps(track, bounds, { style, corridor });
    g.add(terrain.group);
    yield 'terrain';
    if (spans.length) g.add(tall(buildBridges(track, spans, terrain.heightAt, conditions)));
    yield* scenerySteps(track);
    if (track.data.scenery !== 'anello') g.add(tall(buildCircuitScenery(track, terrain.heightAt, conditions)));
    yield 'scenery';
    g.add(tall(buildTrackside(track, terrain.heightAt, undefined, conditions)));
    // ground crosses on a grid, away from the road: parallax on the grass. They lie
    // on the ground (not at height zero, under it); a look that already draws a
    // grid on the ground does not need them
    if (!lookOf(style).grid) {
      const crosses: number[] = [];
      const grid = 40;
      for (let x = minX - 200; x <= maxX + 200; x += grid) {
        for (let z = minZ - 200; z <= maxZ + 200; z += grid) {
          const q = track.closestFar(x, z, track.lastFarDistance + 15);
          if (Math.abs(q.lateral) < track.halfWidth(q.index) + 8) continue;
          // each arm follows the slope, so no end is buried on a hillside
          const lift = 0.05;
          crosses.push(
            x - 0.6, terrain.heightAt(x - 0.6, z) + lift, z, x + 0.6, terrain.heightAt(x + 0.6, z) + lift, z,
            x, terrain.heightAt(x, z - 0.6) + lift, z - 0.6, x, terrain.heightAt(x, z + 0.6) + lift, z + 0.6,
          );
        }
      }
      const cl = segments(crosses);
      cl.name = 'ground-crosses';
      g.add(cl);
    }
  }

  // what a car can run into, from the same plans: ready before anybody drives (src/sim.ts would build it at the first excursion)
  if (!track.hasWalls) solidsOf(track);
  yield 'trackside';

  // mountain range on the horizon; on Monaco the sea side (south-east) stays flat
  const ridge: number[] = [];
  const mountains = lookOf(style).mountain;
  const R = 3000;
  const N = 240;
  let prev: V3 | null = null;
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * Math.PI * 2;
    let h = 60 + 90 * Math.abs(Math.sin(t * 3.0) * Math.cos(t * 7.0)) + 50 * Math.abs(Math.sin(t * 11.0 + 1.3)) * Math.sin(t * 2 + 0.5) ** 2;
    // brown mountains: taller, so the range reads as a solid band above the horizon
    if (mountains) h *= 2.5;
    if (track.data.scenery === 'monaco') {
      // game coords: x = -east, z = north. The sea lies to the south-east.
      const east = -Math.sin(t), north = Math.cos(t);
      const seaward = (east - north) * Math.SQRT1_2; // > 0 towards the sea
      h *= Math.max(0, Math.min(1, -seaward * 2)); // mountains fade into a flat sea horizon
      h = Math.max(h, 2);
    }
    const p: V3 = [cx + Math.sin(t) * R, h, cz + Math.cos(t) * R];
    if (prev) ridge.push(...prev, ...p);
    prev = p;
  }
  const ridgeLines = segments(ridge);
  // with the mountain look the range on the horizon is solid brown, its crest a lighter line
  if (mountains) {
    ridgeLines.material = new THREE.LineBasicMaterial({ color: 0xa8743f });
    const tris: number[] = [];
    for (let k = 0; k < ridge.length; k += 6) {
      const a: V3 = [ridge[k], ridge[k + 1], ridge[k + 2]], b: V3 = [ridge[k + 3], ridge[k + 4], ridge[k + 5]];
      const a0: V3 = [a[0], -1, a[2]], b0: V3 = [b[0], -1, b[2]];
      tris.push(...a0, ...b0, ...b, ...a0, ...b, ...a);
    }
    const mg = new THREE.BufferGeometry();
    mg.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
    const brown = new THREE.Color(MOUNTAIN_BROWN).multiplyScalar(0.85);
    g.add(new THREE.Mesh(mg, new THREE.MeshBasicMaterial({ color: brown, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })));
  }
  g.add(ridgeLines);
  yield 'horizon';

  return g;
}

/**
 * Opaque dark grey asphalt: a filled strip under the whole carriageway (out to the
 * barriers on street circuits, past the kerbs on open tracks). It writes depth,
 * so nothing below or behind the road shows through; lines and tyre marks are
 * drawn on top of it (the fill is pushed back with polygon offset).
 */
function buildRoadSurface(track: Track, spans: BridgeSpan[], pieces: Pieces, conditions: Conditions): THREE.Mesh[] {
  const S = track.samples;
  const n = S.length;
  const open: number[] = [];
  const covered: number[] = [];
  const edge = (i: number, side: number, to: number): V3 => {
    const s = S[i % n];
    const lat = side * to;
    return [s.x + s.nx * lat, s.y, s.z + s.nz * lat];
  };
  /** per bridge: the first vertex of each of its samples */
  const decks = spans.map((s): Deck => ({ lower: s.over.lower, upper: s.over.upper, ranges: [] }));
  const paved = (i: number, side: number, lat: (k: number, side: number, want: number) => number): V3 => edge(i, side, lat(i, side, track.pavedOffset(i)));
  const ends = pieces.each((i, lat) => {
    spans.forEach((s, k) => { if ((i - s.first + n) % n < s.count - 1) decks[k].ranges.push([open.length / 3, 6]); });
    const aL = paved(i, 1, lat), aR = paved(i, -1, lat), bL = paved(i + 1, 1, lat), bR = paved(i + 1, -1, lat);
    (track.inTunnel(S[i].s) ? covered : open).push(...aL, ...aR, ...bR, ...aL, ...bR, ...bL);
  }, () => open.length / 3);
  // in a tunnel the road stops at the barriers, half a metre short of the walls: its floor, a little lower, closes the gap
  for (const [a, b] of track.data.tunnels ?? []) {
    const [i0, count] = tunnelSamples(track, a, b);
    const foot = (i: number, side: number): V3 => {
      const s = S[i % n], lat = side * (track.wallOffset(i % n) + TUNNEL_WALL_GAP);
      return [s.x + s.nx * lat, s.y + TUNNEL_FLOOR, s.z + s.nz * lat];
    };
    for (let k = 0; k < count - 1; k++) {
      const aL = foot(i0 + k, 1), aR = foot(i0 + k, -1), bL = foot(i0 + k + 1, 1), bR = foot(i0 + k + 1, -1);
      covered.push(...aL, ...aR, ...bR, ...aL, ...bR, ...bL);
    }
  }
  const mesh = (pos: number[], name: string, look: Conditions): THREE.Mesh => {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const m = new THREE.Mesh(geom, roadFill(look));
    m.name = name;
    return m;
  };
  const surface = mesh(open, ROAD_SURFACE, conditions);
  pieces.mark(surface, ends);
  if (decks.length) surface.userData.decks = decks;
  return covered.length ? [surface, mesh(covered, ROAD_COVERED, { ...conditions, wet: false })] : [surface];
}

/** Armco-style barriers: two rails + posts on a solid face (./rails). */
function buildBarriers(track: Track, at: (i: number, lat: number, up?: number) => V3, pieces: Pieces, conditions: Conditions = {}): THREE.Group {
  const g = new THREE.Group();
  const H = 1.0;
  const rails: number[] = [];
  const fill: number[] = [];
  /** the top rail again, with the height of the road under each end: its reflection on a wet road */
  const wetRails: number[] = [];
  const wetRoadY: number[] = [];
  /** vertices of the fill, of the rails and of their reflection after each pass */
  const railEnds: number[] = [], wetEnds: number[] = [];
  const ends = pieces.each((i, lat) => {
    if (track.inTunnel(track.samples[i].s)) return;
    const wa = track.wallOffset(i), wb = track.wallOffset(i + 1);
    for (const side of [1, -1]) {
      // (on the road of its twin there is the barrier of the twin, not this one)
      if (lat(i, side, wa) < wa || lat(i + 1, side, wb) < wb) continue;
      const a0 = at(i, wa * side, -0.02), a1 = at(i, wa * side, H);
      const b0 = at(i + 1, wb * side, -0.02), b1 = at(i + 1, wb * side, H);
      rails.push(...a1, ...b1, ...at(i, wa * side, H * 0.5), ...at(i + 1, wb * side, H * 0.5));
      if (i % 4 === 0) rails.push(...a0, ...a1);
      if (conditions.wet) { wetRails.push(...a1, ...b1); wetRoadY.push(a0[1], b0[1]); }
      fill.push(...a0, ...b0, ...b1, ...a0, ...b1, ...a1);
    }
  }, () => {
    railEnds.push(rails.length / 3);
    wetEnds.push(wetRails.length / 3);
    return fill.length / 3;
  });
  // grey, so the barriers don't read as more road edges
  const railLines = segments(rails);
  railLines.material = RAIL_LINES;
  const face = railFaces(fill, conditions);
  pieces.mark(face, ends);
  pieces.mark(railLines, railEnds);
  g.add(face, railLines);
  if (wetRails.length) {
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(wetRails, 3));
    wg.setAttribute('mirrorY', new THREE.Float32BufferAttribute(wetRoadY, 1));
    const wet = new THREE.LineSegments(wg, mirrored(RAIL_LINES, { night: conditions.night, mirror: 'attribute', mirrorLevel: BARRIER_MIRROR, mirrorFade: 1.4 }));
    wet.name = REFLECTIONS;
    wet.renderOrder = 20;
    pieces.mark(wet, wetEnds);
    g.add(wet);
  }
  return g;
}

/**
 * Tunnel: solid tube (black fill writes depth → from inside you only see the
 * tunnel), longitudinal lines along the profile corners, rings every 20 m,
 * ceiling lights. Its floor is asphalt: buildRoadSurface.
 */
function buildTunnel(track: Track, at: (i: number, lat: number, up?: number) => V3, s0: number, s1: number): THREE.Group {
  const g = new THREE.Group();
  // cross-section (lateral, height), left → right, sized to the local road width
  const profAt = (i: number): [number, number][] => {
    const wo = track.wallOffset(i) + TUNNEL_WALL_GAP;
    // (`at` lifts everything by 2 cm)
    const floor = TUNNEL_FLOOR - 0.02;
    return [[wo, floor], [wo, 4.5], [wo - 1.8, TUNNEL_HEIGHT], [-wo + 1.8, TUNNEL_HEIGHT], [-wo, 4.5], [-wo, floor]];
  };
  const [i0, count] = tunnelSamples(track, s0, s1);
  const tris: number[] = [];
  const lines: number[] = [];
  for (let k = 0; k < count; k++) {
    const i = i0 + k;
    const prof = profAt(i), next = profAt(i + 1);
    for (let p = 0; p < prof.length - 1; p++) {
      const a = at(i, prof[p][0], prof[p][1]), b = at(i, prof[p + 1][0], prof[p + 1][1]);
      if (k < count - 1) {
        const c = at(i + 1, next[p][0], next[p][1]), d = at(i + 1, next[p + 1][0], next[p + 1][1]);
        tris.push(...a, ...c, ...d, ...a, ...d, ...b);
      }
      // rings every 20 m and at both portals
      if (k % 10 === 0 || k === count - 1) lines.push(...a, ...b);
    }
    if (k < count - 1) {
      for (let p = 1; p < prof.length - 1; p++) lines.push(...at(i, prof[p][0], prof[p][1]), ...at(i + 1, next[p][0], next[p][1]));
      // ceiling lights: short dash every 6 m
      if (k % 3 === 0) lines.push(...at(i, 0.8, 6.1), ...at(i, -0.8, 6.1));
    }
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
  const tube = segments(lines);
  tube.material = TUNNEL_LINE;
  g.add(new THREE.Mesh(geom, FILL), tube);
  g.name = TUNNEL;
  return g;
}

/** a tunnel from s0 to s1 (m along the lap): its first sample and how many it covers */
function tunnelSamples(track: Track, s0: number, s1: number): [number, number] {
  const i0 = track.indexAtS(s0), i1 = track.indexAtS(s1);
  const n = track.samples.length;
  return [i0, ((i1 - i0 + n) % n) + 1];
}

/** per sample i: 1 when the road from i to i + 1 lies on the floor of a tunnel */
function tunnelFloors(track: Track): Uint8Array {
  const n = track.samples.length;
  const floors = new Uint8Array(n);
  for (const [a, b] of track.data.tunnels ?? []) {
    const [i0, count] = tunnelSamples(track, a, b);
    for (let k = 0; k < count - 1; k++) floors[(i0 + k) % n] = 1;
  }
  return floors;
}

/** the line across the road and the chequered band; the gantry over it is in ./trackside */
function buildStartLine(track: Track): THREE.LineSegments {
  const S = track.samples;
  const s0 = S[0];
  const hw = s0.hw;
  const y = s0.y + 0.02;
  const sf: number[] = [];
  for (const off of [-1.5, 0, 1.5]) {
    const cx = s0.x + s0.tx * off, cz = s0.z + s0.tz * off;
    sf.push(cx - s0.nx * hw, y, cz - s0.nz * hw, cx + s0.nx * hw, y, cz + s0.nz * hw);
  }
  for (let k = -hw; k <= hw; k += 1.5) {
    const cx = s0.x + s0.nx * k, cz = s0.z + s0.nz * k;
    sf.push(cx - s0.tx * 1.5, y, cz - s0.tz * 1.5, cx + s0.tx * 1.5, y, cz + s0.tz * 1.5);
  }
  return segments(sf);
}
