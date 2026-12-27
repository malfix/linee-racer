import type { CarSize } from '../realCars/size';
import type { LineModel, P3, Shell, Stroke, Tone } from './lineModel';

/**
 * What is shown of a car while its drawing has not arrived: two plain boxes
 * of its published size (a body and a cabin), its wheels where they really
 * are, and lamps. It does not try to look like the car; it is there so that a
 * race goes on, with cars that are seen, until the drawing takes its place
 * (src/render/lineModels.ts asks for it again).
 *
 * It is a line model like the drawings: whoever draws a car draws this one in
 * the same way, from outside, from the bonnet, as a ghost and in the menu.
 * No three.js here, the menu uses it too.
 */

/** a slice across a box: where along the car, and from which height to which */
type Slice = [z: number, low: number, high: number];

export const STAND_IN = 'stand-in';

/** height of the bottom of the body (m) */
const FLOOR = 0.2;
/** the opening over a wheel: how high it goes and how wide it is at the bottom and at the top, in radii */
const ARCH_TOP = 2.06, ARCH_FOOT = 1.3, ARCH_HEAD = 0.65;

/** a solid from its slices, all of the same half width */
function box(slices: readonly Slice[], half: number, tone: Tone): Shell {
  const pos = slices.flatMap(([z, lo, hi]) => [-half, lo, z, half, lo, z, half, hi, z, -half, hi, z]);
  const index: number[] = [];
  const at = (i: number): number[] => pos.slice(i * 3, i * 3 + 3);
  const face = (a: number, b: number, c: number): void => {
    // where a slice has no height some corners coincide: no face there
    const same = (p: number, q: number): boolean => at(p).every((v, k) => v === at(q)[k]);
    if (!same(a, b) && !same(b, c) && !same(c, a)) index.push(a, b, c);
  };
  const quad = (a: number, b: number, c: number, d: number): void => { face(a, b, c); face(a, c, d); };
  for (let s = 0; s + 1 < slices.length; s++) {
    for (let k = 0; k < 4; k++) quad(4 * s + k, 4 * s + ((k + 1) % 4), 4 * s + 4 + ((k + 1) % 4), 4 * s + 4 + k);
  }
  const last = 4 * (slices.length - 1);
  quad(3, 2, 1, 0);
  quad(last, last + 1, last + 2, last + 3);
  return { tone, pos: Float32Array.from(pos), index: Uint16Array.from(index) };
}

/** the edges of that solid */
function edges(slices: readonly Slice[], half: number, tone: Tone): Stroke[] {
  const line = (points: P3[]): Stroke => ({ rank: 1, tone, points });
  const [first, last] = [slices[0], slices[slices.length - 1]];
  return [
    ...[-half, half].flatMap((x) => [line(slices.map(([z, lo]): P3 => [x, lo, z])), line(slices.map(([z, , hi]): P3 => [x, hi, z]))]),
    ...[first, last].map(([z, lo, hi]) => line([[-half, lo, z], [half, lo, z], [half, hi, z], [-half, hi, z], [-half, lo, z]])),
  ];
}

export function standIn(s: CarSize): LineModel {
  const { rF, rR, wF, wR } = s.wheels, tail = s.nose - s.length;
  const wheels = [{ z: s.wheelbase / 2, r: rF }, ...(s.rears ?? [-s.wheelbase / 2]).map((z) => ({ z, r: rR }))];
  const top = ARCH_TOP * Math.max(rF, rR);

  // the body: between the wheels where they are in the open, else as wide as the car and cut out over them
  const deck = s.openWheel ? 0.42 * s.height : Math.max(0.55 * s.height, top + 0.03);
  const half = s.openWheel ? Math.min(0.38, (s.track - Math.max(wF, wR)) / 2 - 0.08) : s.width / 2;
  /** the lower edge of the body: straight, up and over each wheel */
  const low = (z: number): number => wheels.reduce((y, w) => {
    const far = Math.abs(z - w.z) / w.r, share = Math.min(1, Math.max(0, (ARCH_FOOT - far) / (ARCH_FOOT - ARCH_HEAD)));
    return Math.max(y, FLOOR + share * (ARCH_TOP * w.r - FLOOR));
  }, FLOOR);
  const corners = s.openWheel ? [] : [
    ...wheels.flatMap((w) => [-ARCH_FOOT, -ARCH_HEAD, ARCH_HEAD, ARCH_FOOT].map((k) => w.z + k * w.r)),
    ...(s.rears ? [(s.rears[0] + s.rears[1]) / 2] : []),
  ].filter((z) => z > tail + 0.02 && z < s.nose - 0.02);
  const along = [tail, ...corners.sort((a, b) => a - b), s.nose];
  const body = along.map((z): Slice => [z, s.openWheel ? FLOOR : low(z), deck]);

  const L = s.wheelbase, cabinHalf = half * 0.8;
  const cabin: Slice[] = [[-0.45 * L, deck, deck], [-0.32 * L, deck, s.height], [0.02 * L, deck, s.height], [0.2 * L, deck, deck]];

  // lenses near the corners of the two ends, a hair off the metal
  const lens = (z: number, x0: number, x1: number, y0: number, y1: number): P3[][] =>
    [1, -1].map((side): P3[] => [[side * x0, y0, z], [side * x1, y0, z], [side * x1, y1, z], [side * x0, y1, z]]);
  const front = low(s.nose), back = low(tail);
  const y = (from: number, k: number): number => (s.openWheel ? FLOOR : from) + k * (deck - (s.openWheel ? FLOOR : from));
  return {
    id: STAND_IN,
    wheel: { rim: 0.64, spokes: 5, grooves: 0 },
    shells: [box(body, half, 'body'), box(cabin, cabinHalf, 'glass')],
    lines: [...edges(body, half, 'body'), ...edges(cabin, cabinHalf, 'glass')],
    lamps: {
      head: s.openWheel ? [] : lens(s.nose + 0.005, 0.6 * half, 0.92 * half, y(front, 0.5), y(front, 0.8)),
      tail: lens(tail - 0.005, 0.6 * half, 0.92 * half, y(back, 0.5), y(back, 0.8)),
      reverse: [lens(tail - 0.005, 0, 0.15 * half, y(back, 0.3), y(back, 0.45))[0]],
      beam: { y: y(front, 0.65), z: s.nose },
    },
  };
}
