import type { Credit, Rank, Tone, WheelLook } from '../../src/render/lineModel';
import type { CarDrawing } from './encode';
import { HandMade, resized } from './build';
import { bounds, pick, type Soup } from './gltf';
import { decimate, distance, leftOf, polish, surfaceOf, weld, type Mesh } from './hull';
import { follow, leftHalf, lift, loops, simplify, simplifyLoop, smoothPath, snap } from './trace';
import { closed, dilate, edgeMap, EMPTY, View, type V3, type ViewName } from './views';

/**
 * From a 3D model to the drawing of a car. A recipe says what each part of
 * the model is and which lines matter; the geometry is read from pictures of
 * the car (views.ts), so the recipe has few numbers in it: names of materials,
 * and a point here and there on a shut line for the tool to follow.
 */
export interface Recipe {
  id: string;
  credit: Credit;
  /** the materials alone do not tell the parts apart: names are "part/material" (gltf.ts) */
  byPart?: boolean;
  /** what the model has and the car has not (rally lamps, mud flaps, an aerial), taken away before anything is measured: the triangles of `of` whose middle is in this box (m on either side, the model's own frame) */
  strip?: { of: RegExp; lo: V3; hi: V3 }[];
  /** the model is one mesh of one material: its loose pieces get the names "piece 0" (the most triangles), "piece 1" and so on */
  loose?: boolean;
  /** pieces the model does not name: the triangles of `of` whose middle is in this box of the car's frame (m, x on either side) get the name `as` */
  split?: { of: RegExp; lo: V3; hi: V3; as: string }[];
  /** flat pieces added to the model, on both sides, to close an opening too wide to `fill`: corners in the car's frame, in order round the edge */
  patch?: { as: string; corners: V3[] }[];
  /** draw the car from the model's right half instead of the left: for a model with an opening on one side only */
  fromRight?: boolean;
  /** the model looks towards -z: turn it round before anything else; 'quarter': it looks towards -x; a number: by how many degrees, from +z towards +x, its nose is off */
  turned?: boolean | 'quarter' | number;
  /** corrections of the shape where the model is not like the real car: where a point of it (car's frame, m) should be */
  shape?: (p: V3) => V3;
  /** deep openings (a grille, a vent) closed in the picture of a view, inside a box of it (m) on both sides of the car: no wider than `width` one way or the other. Their edges are drawn with lines laid on the lid */
  plugs?: { view: ViewName; lo: [number, number]; hi: [number, number]; width: number }[];
  /** materials that are not drawn at all: the interior, the wheels (the game has its own) */
  discard: RegExp;
  /** materials measured for the length (all by default) and the width of the car (without mirrors and arch trims) */
  widthOf: RegExp;
  /** measure the width only below this share of the height: for mirrors that are one mesh with the body */
  widthBelow?: number;
  /** materials measured for the height, when those of the width do not reach the roof */
  heightOf?: RegExp;
  /** materials of the tyres: they say where the axles and the ground are */
  tyres: RegExp;
  /** parts with a surface of their own instead of being melted into the body: bumpers, mirrors */
  shells: { of: RegExp; tone: Tone; triangles: number; weld?: number }[];
  /** parts of the body painted differently: their outline takes this tone */
  areas?: { of: RegExp; view: ViewName; tone: Tone }[];
  /** the model is another version of the car (the road car of a racing one): it is fitted to the published size of that one, and the recipe adds the difference */
  size?: Partial<Dims>;
  /** where a point of the finished drawing goes (car's frame, m): the points of the recipe were read at the `size` it gives, and the published one is another */
  after?: (p: V3) => V3;
  /** triangles of half the body */
  bodyTriangles: number;
  /** narrower grooves than this are filled before the surface is made (m, 0.02 by default), in every view or in the ones given */
  fill?: number | Partial<Record<ViewName, number>>;
  wheel: WheelLook;
  /** points of a line less than this off the straight are left out after it is laid on the surface (m): for a surface of many small faces, that lift it a little at every step */
  tidy?: number;
  /** how far over the surface the lines are laid (m, 0.004 by default): more for a car whose nearly flat panels are seen edge-on, where the next face hides the line here and there and it looks dashed */
  over?: number;
  lines: LineRule[];
  /** surfaces and lines made by hand (build.ts) next to the model's: what it lacks, or what the car has on one side only (`mirror` false) */
  extra?: (c: HandMade) => void;
  /** parts to outline, or, for lenses behind a grille, the corners of each as seen from the front (head) or the rear, laid on the surface */
  lamps: Record<'head' | 'tail' | 'reverse', RegExp | [number, number][][] | null>;
}

interface LineLook { rank: Rank; tone?: Tone; tol?: number; smooth?: number }
export type LineRule = LineLook & (
  /** the outline of a part as seen from one side; `parts` = how many separate pieces to take on this half */
  | { kind: 'outline'; view: ViewName; of: RegExp; parts?: number; grow?: number; alone?: boolean }
  /** the line that runs through the given points of a view (metres across, metres up): between them it follows the nearest groove or crease; `rim`: it is the edge of the wheel arches (side view); `clear`: an arch lower than this over the real tyre is raised to it (m); `round`: the surface gets corners of its own along the arches, so that its edge is as round as the line; `exact`: straight from point to point, whatever creases are near, and just outside the panel instead of raised off the surface, which would make an arch wavy; `drawn` false: a rim that only shapes the surface, the line itself being given by the recipe */
  | { kind: 'trace'; view: ViewName; through: [number, number][]; loop?: boolean; snap?: number; rim?: boolean; clear?: number; round?: boolean; exact?: boolean; drawn?: false }
  /** straight from point to point, laid on the surface of the view (or of the given parts); `filled`: on the surface with its recesses closed as `fill` says, for a line across or round one of them */
  | { kind: 'laid'; view: ViewName; through: [number, number][]; of?: RegExp; mirror?: boolean; filled?: boolean }
  /** exactly where the points say, in the car's frame: for what stands clear of the surface */
  | { kind: 'free'; through: V3[]; mirror?: boolean }
);

export interface Dims { length: number; width: number; height: number; wheelbase: number }
export interface Fit { scale: V3; uniform: number; distortion: V3; wheelbaseError: number }

/** the model in the car's frame and at the car's published size; each axis has its own scale, reported */
export function fitToCar(s: Soup, r: Pick<Recipe, 'widthOf' | 'widthBelow' | 'heightOf' | 'tyres' | 'discard' | 'size'>, dims: Dims): { soup: Soup; fit: Fit } {
  const d = { ...dims, ...r.size };
  const tyres = bounds(pick(s, r.tyres).pos);
  const paint = pick(s, r.widthOf).pos, all = bounds(s.pos), body = bounds(paint);
  const roof = r.heightOf ? bounds(pick(s, r.heightOf).pos).hi[1] : body.hi[1];
  if (r.widthBelow !== undefined) {
    const top = tyres.lo[1] + (roof - tyres.lo[1]) * r.widthBelow;
    const low = paint.filter((_, i) => paint[i - (i % 3) + 1] < top);
    [body.lo[0], body.hi[0]] = [bounds(low).lo[0], bounds(low).hi[0]];
  }
  // axles: the tyres of the front half and of the back half
  const tp = pick(s, r.tyres).pos;
  const mid = (tyres.lo[2] + tyres.hi[2]) / 2;
  const zs = (front: boolean): number => {
    let lo = Infinity, hi = -Infinity;
    for (let i = 2; i < tp.length; i += 3) if (tp[i] > mid === front) { lo = Math.min(lo, tp[i]); hi = Math.max(hi, tp[i]); }
    return (lo + hi) / 2;
  };
  const zF = zs(true), zR = zs(false), ground = tyres.lo[1];
  // the wheelbase decides the scale along the car: the wheels must sit in their arches
  const scale: V3 = [d.width / (body.hi[0] - body.lo[0]), d.height / (roof - ground), d.length / (all.hi[2] - all.lo[2])];
  const uniform = (scale[1] + scale[2]) / 2;
  const x0 = (body.lo[0] + body.hi[0]) / 2, z0 = (zF + zR) / 2;
  const wb = (zF - zR) * scale[2];
  const pos = new Float32Array(s.pos.length);
  // what is between the axles is stretched to the real wheelbase, the overhangs keep the real length
  const half = ((zF - zR) / 2) * scale[2], real = d.wheelbase / 2;
  const nose = (all.hi[2] - z0) * scale[2], tail = (all.lo[2] - z0) * scale[2];
  const along = (z: number): number => {
    if (Math.abs(z) <= half) return (z * real) / half;
    return z > 0 ? real + ((z - half) * (nose - real)) / (nose - half) : -real + ((z + half) * (tail + real)) / (tail + half);
  };
  for (let i = 0; i < pos.length; i += 3) {
    pos[i] = (s.pos[i] - x0) * scale[0];
    pos[i + 1] = (s.pos[i + 1] - ground) * scale[1];
    pos[i + 2] = along((s.pos[i + 2] - z0) * scale[2]);
  }
  return {
    soup: { ...s, pos },
    fit: { scale, uniform, distortion: scale.map((v) => v / uniform - 1) as V3, wheelbaseError: wb / d.wheelbase - 1 },
  };
}

/** is triangle `t` one of `of`, with its middle in the box (x on either side)? */
function inBox(s: Soup, t: number, r: { of: RegExp; lo: V3; hi: V3 }): boolean {
  if (!r.of.test(s.names[s.mat[t]])) return false;
  const c = [0, 1, 2].map((k) => (s.pos[t * 9 + k] + s.pos[t * 9 + 3 + k] + s.pos[t * 9 + 6 + k]) / 3);
  c[0] = Math.abs(c[0]);
  return c.every((v, k) => v >= r.lo[k] && v <= r.hi[k]);
}

/** the model without what the car has not */
export function stripped(s: Soup, rules: NonNullable<Recipe['strip']>): Soup {
  const kept = [...s.mat.keys()].filter((t) => !rules.some((r) => inBox(s, t, r)));
  const pos = new Float32Array(kept.length * 9);
  kept.forEach((t, i) => pos.set(s.pos.subarray(t * 9, t * 9 + 9), i * 9));
  return { pos, mat: Uint16Array.from(kept, (t) => s.mat[t]), names: s.names };
}

/** name every group of triangles that share corners: "piece 0" is the one with the most, then in order of size, and of the file where they are equal */
export function loosePieces(s: Soup, tol = 0.0001): Soup {
  const ids = new Map<string, number>(), up: number[] = [];
  const root = (a: number): number => { while (up[a] !== a) { up[a] = up[up[a]]; a = up[a]; } return a; };
  const corner = (o: number): number => {
    const key = [0, 1, 2].map((k) => Math.round(s.pos[o + k] / tol)).join();
    let id = ids.get(key);
    if (id === undefined) { id = up.push(up.length) - 1; ids.set(key, id); }
    return id;
  };
  const first = Array.from(s.mat, (_, t) => {
    const [a, b, c] = [0, 3, 6].map((k) => corner(t * 9 + k));
    up[root(a)] = root(b);
    up[root(b)] = root(c);
    return a;
  });
  const size = new Map<number, number>();
  for (const a of first) size.set(root(a), (size.get(root(a)) ?? 0) + 1);
  const order = new Map([...size].sort((a, b) => b[1] - a[1]).map(([r], i) => [r, i]));
  return { pos: s.pos, mat: Uint16Array.from(first, (a) => order.get(root(a))!), names: [...order.values()].map((i) => `piece ${i}`) };
}

/** give their own name to the pieces the recipe singles out by where they are */
export function splitParts(s: Soup, rules: NonNullable<Recipe['split']>): Soup {
  const names = [...s.names], mat = Uint16Array.from(s.mat);
  for (const r of rules) {
    let id = names.indexOf(r.as);
    if (id < 0) id = names.push(r.as) - 1;
    for (let t = 0; t < mat.length; t++) if (inBox(s, t, r)) mat[t] = id;
  }
  return { pos: s.pos, mat, names };
}

/** turned on the spot: a model that looks backwards, towards -x ('quarter'), or a number of degrees from +z towards +x, looks towards +z, as the tool expects */
export function turned(s: Soup, by: true | 'quarter' | number = true): Soup {
  if (by === 'quarter') return { ...s, pos: s.pos.map((v, i, p) => [p[i + 2], v, -p[i - 2]][i % 3]) };
  if (by === true) return { ...s, pos: s.pos.map((v, i) => (i % 3 === 1 ? v : -v)) };
  const sin = Math.sin((by * Math.PI) / 180), cos = Math.cos((by * Math.PI) / 180);
  return { ...s, pos: s.pos.map((v, i, p) => (i % 3 === 1 ? v : i % 3 ? p[i - 2] * sin + v * cos : v * cos - p[i + 2] * sin)) };
}

/** add the recipe's flat pieces, one on each side */
export function patched(s: Soup, pieces: NonNullable<Recipe['patch']>): Soup {
  const pos = [...s.pos], mat = [...s.mat], names = [...s.names];
  for (const { as, corners } of pieces) {
    let id = names.indexOf(as);
    if (id < 0) id = names.push(as) - 1;
    for (const side of [1, -1]) for (let i = 2; i < corners.length; i++) {
      for (const p of [corners[0], corners[i - 1], corners[i]]) pos.push(p[0] * side, p[1], p[2]);
      mat.push(id);
    }
  }
  return { pos: Float32Array.from(pos), mat: Uint16Array.from(mat), names };
}

/** the car seen in a mirror: left and right change places, the triangles keep facing outwards */
export function mirrored(s: Soup): Soup {
  const pos = new Float32Array(s.pos.length);
  for (let i = 0; i < pos.length; i += 9) for (const [to, from] of [[0, 0], [3, 6], [6, 3]]) {
    pos[i + to] = -s.pos[i + from]; pos[i + to + 1] = s.pos[i + from + 1]; pos[i + to + 2] = s.pos[i + from + 2];
  }
  return { ...s, pos };
}

/** a roof to round: from what height it begins, how far it goes to the side, its middle along the car, half its length (m) */
export interface Roof { from: number; side: number; at: number; half: number }

/**
 * After the shape of a recipe, a roof a little rounder: the middle up by `up`
 * or the rails down by `down` (m; then the height stays). On a flat roof the
 * far edge is hidden by pieces by the face next to it, and looks dashed.
 */
export const crowned = (roof: Roof, { up = 0, down = 0 }: { up?: number; down?: number }, shape: (p: V3) => V3 = (p) => p) => (p: V3): V3 => {
  const [x, y, z] = shape(p);
  const f = Math.max(0, 1 - (x / roof.side) ** 2) * Math.max(0, 1 - ((z - roof.at) / roof.half) ** 2);
  return [x, y + (up * f - down * (1 - f)) * Math.max(0, Math.min(1, (y - roof.from) / 0.05)), z];
};

/** the model with its shape corrected by the recipe */
export function reshaped(s: Soup, shape: (p: V3) => V3): Soup {
  const pos = new Float32Array(s.pos.length);
  for (let i = 0; i < pos.length; i += 3) pos.set(shape([s.pos[i], s.pos[i + 1], s.pos[i + 2]]), i);
  return { ...s, pos };
}

/** close the deep openings of a picture that a recipe names */
export function plug(v: View, plugs: NonNullable<Recipe['plugs']>): void {
  for (const p of plugs) {
    if (p.view !== v.name) continue;
    const lid = closed(v, p.width / 2);
    for (let j = 0; j < v.height; j++) for (let i = 0; i < v.w; i++) {
      const h = v.h0 + i * v.res, u = v.v0 + j * v.res, across = v.name === 'side' ? h : Math.abs(h), k = j * v.w + i;
      if (across >= p.lo[0] && across <= p.hi[0] && u >= p.lo[1] && u <= p.hi[1]) v.depth[k] = lid[k];
    }
  }
}

const RES = 0.002;

export interface Studio { soup: Soup; views: Record<ViewName, View>; smooth: Record<ViewName, Float32Array>; edges: Record<ViewName, Float32Array> }

/** the pictures of the car */
export function studio(soup: Soup, plugs: NonNullable<Recipe['plugs']> = []): Studio {
  const b = bounds(soup.pos), m = 0.03;
  const make = (name: ViewName): View => {
    const [h, v] = name === 'side' ? [2, 1] : name === 'top' ? [0, 2] : [0, 1];
    const view = new View(name, RES, b.lo[h] - m, b.lo[v] - m, b.hi[h] + m, b.hi[v] + m).draw(soup);
    plug(view, plugs);
    return view;
  };
  const views = { side: make('side'), front: make('front'), rear: make('rear'), top: make('top') };
  const each = <T>(f: (v: View) => T): Record<ViewName, T> => ({ side: f(views.side), front: f(views.front), rear: f(views.rear), top: f(views.top) });
  const smooth = each((v) => closed(v, 0.012));
  return { soup, views, smooth, edges: each((v) => edgeMap(v, smooth[v.name])) };
}

/** what a view sees, with the grooves and recesses closed as the recipe says */
const filledOf = (v: View, fill: Recipe['fill']): Float32Array => closed(v, (typeof fill === 'number' ? fill : fill?.[v.name]) ?? 0.02);

/**
 * The body as one closed surface: a point is inside when it is behind what is
 * seen from every side. Shut lines are filled, the interior and the far sides
 * of the panels disappear, and the wheels get their wells.
 */
function bodySurface(s: Studio, wells: { z: number; r: number; inner: number }[], fill: Recipe['fill'], triangles: number): Mesh {
  const names: ViewName[] = ['side', 'front', 'rear', 'top'];
  const maps = names.map((n) => {
    const v = s.views[n], d = filledOf(v, fill);
    // where a well is open to the road the side view sees through it: the wall behind the wheel stops it
    if (n === 'side') {
      for (let j = 0; j < v.height; j++) for (let i = 0; i < v.w; i++) {
        const z = v.h0 + i * v.res, y = v.v0 + j * v.res, k = j * v.w + i;
        for (const w of wells) if (Math.hypot(z - w.z, y - w.r) < w.r * 1.25 && y > 0.05) d[k] = Math.max(d[k], w.inner);
      }
    }
    return { v, d };
  });
  const b = bounds(s.soup.pos);
  const sample = (m: { v: View; d: Float32Array }, h: number, u: number): number => {
    const [x, y] = m.v.px(h, u);
    const i = Math.floor(x), j = Math.floor(y);
    if (i < 0 || j < 0 || i + 1 >= m.v.w || j + 1 >= m.v.height) return EMPTY;
    const k = j * m.v.w + i, fx = x - i, fy = y - j;
    const [a, c, e, g] = [m.d[k], m.d[k + 1], m.d[k + m.v.w], m.d[k + m.v.w + 1]];
    if (Math.min(a, c, e, g) === EMPTY) return EMPTY;
    return (a * (1 - fx) + c * fx) * (1 - fy) + (e * (1 - fx) + g * fx) * fy;
  };
  const f = (x: number, y: number, z: number): number => {
    let inside = Infinity;
    for (const m of maps) {
      const [h, u, d] = m.v.project([x, y, z]);
      const depth = sample(m, h, u);
      if (depth === EMPTY) return -1;
      inside = Math.min(inside, depth - d);
    }
    return inside;
  };
  const step = 0.0125;
  const m = surfaceOf(f, [0, b.lo[1], b.lo[2] - step], [b.hi[0] + step, b.hi[1] + step, b.hi[2] + step], step);
  return decimate(polish(m, 14), triangles);
}

/** the triangle a b c with a corner `m` on the side a b, and perhaps on the others, cut into triangles */
function halves(a: number, b: number, c: number, m: number, n?: number, o?: number): Mesh['t'] {
  if (n !== undefined && o !== undefined) return [[a, m, o], [m, b, n], [o, n, c], [m, n, o]];
  if (n !== undefined) return [[a, m, n], [m, b, n], [a, n, c]];
  if (o !== undefined) return [[a, m, o], [m, b, c], [m, c, o]];
  return [[a, m, c], [m, b, c]];
}

/**
 * The edge of the wheel wells as the line of the arches says, not as few
 * triangles leave it: every corner of the surface near that line is moved on
 * to it, so that the roof of a well has no steps to show as stray outlines.
 * `round`: an edge whose middle is within `reach` of the line is split to follow it.
 */
export function toRim(hull: Mesh, wheels: { z: number; r: number; inner: number }[], line: V3[], round = false, reach = 0.06): void {
  const moved = new Set<number>();
  hull.v.forEach((p, i) => {
    const w = wheels.find((x) => Math.abs(p[2] - x.z) < x.r * 1.5);
    if (!w || p[0] < w.inner - 0.03 || p[1] < w.r * 0.9) return;
    let best = 0.045, to: V3 | null = null;
    for (const q of line) { const d = Math.hypot(q[1] - p[1], q[2] - p[2]); if (d < best) { best = d; to = q; } }
    if (to) { p[1] = to[1]; p[2] = to[2]; moved.add(i); }
  });
  if (!round) return;
  // an edge that cuts across the curve is split where it is furthest, until it follows it
  for (let pass = 0; pass < 4; pass++) {
    const cuts = new Map<string, number>();
    const cut = (a: number, b: number): number | undefined => {
      if (!moved.has(a) || !moved.has(b)) return undefined;
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      if (cuts.has(key)) { const id = cuts.get(key)!; return id < 0 ? undefined : id; }
      const [, y, z] = hull.v[a].map((v, k) => (v + hull.v[b][k]) / 2);
      let best = reach, to: V3 | null = null;
      for (const q of line) { const d = Math.hypot(q[1] - y, q[2] - z); if (d < best) { best = d; to = q; } }
      const id = to && best > 0.007 ? hull.v.push([(hull.v[a][0] + hull.v[b][0]) / 2, to[1], to[2]]) - 1 : -1;
      cuts.set(key, id);
      if (id >= 0) moved.add(id);
      return id < 0 ? undefined : id;
    };
    let split = false;
    hull.t = hull.t.flatMap((t) => {
      for (let k = 0; k < 3; k++) {
        const [a, b, c] = [t[k], t[(k + 1) % 3], t[(k + 2) % 3]];
        const m = cut(a, b);
        if (m !== undefined) { split = true; return halves(a, b, c, m, cut(b, c), cut(c, a)); }
      }
      return [t];
    });
    if (!split) break;
  }
}

/** the drawing of a car: `soup` in the car's frame, without what the recipe discards */
export function draw(soup: Soup, r: Recipe, wheels: { z: number; r: number; inner: number }[], log: (s: string) => void = () => {}): CarDrawing {
  const loose = r.shells.map((x) => x.of);
  const names = soup.names.map((n) => (loose.some((re) => re.test(n)) ? '' : n));
  const body = pick({ ...soup, names }, /./);
  const s = studio({ ...body, names: soup.names }, r.plugs);
  const whole = r.shells.length ? studio(soup, r.plugs) : s;

  const hull = bodySurface(s, wheels, r.fill, r.bodyTriangles);
  log(`body: ${hull.t.length} triangles a side`);
  /** the pixels a line runs through */
  const traced = (rule: Extract<LineRule, { kind: 'trace' }>): [number, number][] => {
    const v = s.views[rule.view], e = s.edges[rule.view];
    if (rule.exact) return rule.through.map(([h, u]) => v.px(h, u));
    const pins = rule.through.map(([h, u]) => snap(e, v.w, v.height, v.px(h, u), (rule.snap ?? 0.02) / RES));
    if (rule.loop) pins.push(pins[0]);
    const path: [number, number][] = [];
    for (let i = 1; i < pins.length; i++) path.push(...follow(e, v.w, v.height, pins[i - 1], pins[i]).slice(i > 1 ? 1 : 0));
    const line = smoothPath(path, rule.smooth ?? 20, rule.loop);
    // a model with small tyres has low arches: stretched upwards from the axle, their feet stay where they are
    if (rule.clear !== undefined) for (const w of wheels) {
      const [cx, cy] = v.px(w.z, w.r), near = line.filter((p) => Math.abs(p[0] - cx) * RES < w.r * 1.3);
      const k = ((w.r + rule.clear) / RES) / (Math.max(...near.map((p) => p[1])) - cy);
      if (k > 1) for (const p of near) if (p[1] > cy) p[1] = cy + (p[1] - cy) * k;
    }
    return line;
  };
  const areaOf = (t: Mesh['t'][number]): Tone => {
    const c = [0, 1, 2].map((k) => t.reduce((n, i) => n + hull.v[i][k], 0) / 3);
    for (const a of r.areas ?? []) {
      const v = s.views[a.view], [h, u, d] = v.project(c), [x, y] = v.px(h, u).map(Math.round);
      const k = y * v.w + x;
      if (v.id[k] !== 0xffff && a.of.test(soup.names[v.id[k]]) && Math.abs(v.depth[k] - d) < 0.03) return a.tone;
    }
    return 'body';
  };
  for (const rim of r.lines) if (rim.kind === 'trace' && rim.rim) toRim(hull, wheels, traced(rim).map((p) => s.views.side.point(p[0], p[1], 0)), rim.round, rim.exact ? 0.15 : undefined);
  const tones = hull.t.map(areaOf);
  const shells: CarDrawing['shells'] = [...new Set(tones)].map((tone) => ({ tone, mirror: true, mesh: { v: hull.v, t: hull.t.filter((_, i) => tones[i] === tone) } }));
  for (const x of r.shells) {
    const m = decimate(leftOf(weld(pick(soup, x.of).pos, x.weld ?? 0.0005)), x.triangles, 0.005);
    log(`${x.of.source}: ${m.t.length} triangles a side`);
    shells.push({ tone: x.tone, mirror: true, mesh: m });
  }

  /** just above the surface that hides what is behind: a line under it would come and go */
  const lay = (p: V3[], over = r.over ?? 0.004): V3[] => {
    const out: V3[] = [];
    const raise = (q: V3): V3 => {
      const { d, n } = distance(hull, q);
      return d < over && d > -0.05 ? [q[0] === 0 ? 0 : Math.max(0, q[0] + n[0] * (over - d)), q[1] + n[1] * (over - d), q[2] + n[2] * (over - d)] : q;
    };
    p.forEach((q, i) => {
      if (i) {
        // where the surface bulges between two points the line goes over it
        const a = p[i - 1], n = Math.floor(Math.hypot(q[0] - a[0], q[1] - a[1], q[2] - a[2]) / 0.06);
        for (let k = 1; k <= n; k++) {
          const m = a.map((v, c) => v + ((q[c] - v) * k) / (n + 1)) as V3;
          const up = raise(m);
          if (Math.hypot(up[0] - m[0], up[1] - m[1], up[2] - m[2]) > 0.003) out.push(up);
        }
      }
      out.push(raise(q));
    });
    return out;
  };

  const lines: CarDrawing['lines'] = [];
  /** outlines, on the car's left half, of the parts whose material matches */
  const outlines = (view: ViewName, of: RegExp, grow = 0.003, alone = false): V3[][] => {
    const st = loose.some((re) => soup.names.some((n) => of.test(n) && re.test(n))) ? whole : s;
    const v = alone ? new View(view, RES, st.views[view].h0, st.views[view].v0, st.views[view].h0 + st.views[view].w * RES, st.views[view].v0 + st.views[view].height * RES).draw(pick(soup, of)) : st.views[view];
    const ok = soup.names.map((n) => of.test(n));
    const raw = new Float32Array(v.id.length);
    for (let k = 0; k < raw.length; k++) raw[k] = v.id[k] !== 0xffff && ok[v.id[k]] ? 1 : 0;
    const g = Math.max(1, Math.round(grow / RES));
    const shut = dilate(dilate(raw, v.w, v.height, g), v.w, v.height, g, -1);
    const surface = alone ? closed(v, 0.012) : st.smooth[view];
    return loops(Uint8Array.from(shut), v.w, v.height).map((l) => l.map((p) => lift(v, surface, p)));
  };

  for (const rule of r.lines) {
    const tone = rule.tone ?? 'body', tol = rule.tol ?? 0.005;
    const add = (p: V3[], mirror = true): void => { if (p.length > 1) lines.push({ rank: rule.rank, tone, mirror, points: r.tidy ? simplify(lay(p), r.tidy) : lay(p) }); };
    if (rule.kind === 'free') lines.push({ rank: rule.rank, tone, mirror: rule.mirror ?? true, points: rule.through });
    else if (rule.kind === 'outline') {
      const parts = outlines(rule.view, rule.of, rule.grow, rule.alone)
        .map((l) => smoothPath(l, rule.smooth ?? 6, true))
        .flatMap((l) => (l.every((p) => p[0] > 0) ? [simplifyLoop(l, tol)] : l.every((p) => p[0] < 0) ? [] : leftHalf([...l, l[0]]).map((h) => simplify(h, tol))))
        .slice(0, rule.parts ?? 1);
      if (!parts.length) throw new Error(`${r.id}: nothing to outline for ${rule.of.source}`);
      parts.forEach((p) => add(p));
    } else {
      const v = s.views[rule.view];
      if (rule.kind === 'trace') {
        if (rule.drawn === false) continue;
        const on = traced(rule).map((p) => {
          const q = lift(v, s.smooth[rule.view], p);
          if (!rule.rim) return q;
          // the edge of a hole: as far out as the panel just beside it, away from the axle
          const w = wheels.reduce((a, b) => (Math.abs(b.z - q[2]) < Math.abs(a.z - q[2]) ? b : a));
          const dz = q[2] - w.z, dy = Math.max(0.05, q[1] - w.r), l = Math.hypot(dz, dy);
          const near = [0.008, 0.014, 0.02].map((k) => lift(v, s.smooth[rule.view], v.px(q[2] + (dz / l) * k, q[1] + (dy / l) * k))[0]);
          return [Math.max(q[0], ...near), q[1], q[2]] as V3;
        });
        if (rule.exact) { lines.push({ rank: rule.rank, tone, mirror: true, points: on.map(([x, y, z]) => [x + 0.004, y, z] as V3) }); continue; }
        const soft = smoothPath(on, 4, rule.loop);
        for (const h of leftHalf(soft)) add(simplify(h, tol));
      } else {
        const st = rule.of ? whole : s;
        const vv = st.views[rule.view];
        const surface = rule.filled ? filledOf(vv, r.fill) : st.smooth[rule.view];
        const path = rule.through.map(([h, u]) => lift(vv, surface, vv.px(h, u)));
        add(path, rule.mirror ?? true);
      }
    }
  }

  const own = new HandMade();
  r.extra?.(own);
  shells.push(...own.shells);
  lines.push(...own.lines);

  const outside = (p: V3): V3 => { const { d, n } = distance(hull, p); return d < 0.004 ? p.map((x, k) => x + n[k] * (0.004 - d)) as V3 : p; };
  const lens = (re: Recipe['lamps']['head'], view: ViewName): V3[][] => (Array.isArray(re) ? re.map((l) => l.map(([h, u]) => outside(lift(s.views[view], s.smooth[view], s.views[view].px(h, u))))) : re ? outlines(view, re, 0.004)
    .filter((l) => l.every((p) => p[0] > 0) && l.length > 12)
    .map((l) => simplifyLoop(smoothPath(l, 6, true), 0.003).slice(0, -1).map(outside)) : []);
  const head = lens(r.lamps.head, 'front'), tail = lens(r.lamps.tail, 'rear'), reverse = lens(r.lamps.reverse, 'rear');
  const at = head.flat();
  const y = at.reduce((n, p) => n + p[1], 0) / Math.max(1, at.length), z = Math.max(...at.map((p) => p[2]));
  const drawing: CarDrawing = { id: r.id, credit: r.credit, wheel: r.wheel, shells, lines, lamps: { head, tail, reverse, beam: [y, z] } };
  return r.after ? resized(drawing, r.after) : drawing;
}
