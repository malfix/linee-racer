import type { P3, WheelLook } from './lineModel';

/**
 * A wheel as lines, for the race and the menu alike: centre at the origin,
 * axle along x. The tyre has rounded shoulders; the rim is the car's own
 * (a pressed steel disc with a hub cap, spokes, or the crossed ones of a wire
 * wheel).
 */
const SIDES = 24;

/** the outline of half a tyre from the rim out: across (share of the width, from the middle), radius (share) */
const SECTION: [number, number][] = [[0.42, 0.62], [0.5, 0.8], [0.47, 0.95], [0.34, 1]];

const ring = (x: number, r: number, n = SIDES): P3[] =>
  Array.from({ length: n + 1 }, (_, i): P3 => [x, Math.cos((i / n) * 2 * Math.PI) * r, Math.sin((i / n) * 2 * Math.PI) * r]);

/** the surface of the tyre and of the discs that close it */
export function tyreMesh(r: number, width: number): { pos: Float32Array; index: Uint16Array } {
  const profile: [number, number][] = [[-0.42, 0], ...SECTION.map(([x, q]): [number, number] => [-x, q]), ...[...SECTION].reverse(), [0.42, 0]];
  const pos: number[] = [], index: number[] = [];
  for (const [x, q] of profile) for (const p of ring(x * width, q * r).slice(0, SIDES)) pos.push(...p);
  for (let k = 0; k + 1 < profile.length; k++) for (let i = 0; i < SIDES; i++) {
    const a = k * SIDES + i, b = k * SIDES + ((i + 1) % SIDES), c = a + SIDES, d = b + SIDES;
    if (profile[k][1] > 0) index.push(a, c, b);
    if (profile[k + 1][1] > 0) index.push(b, c, d);
  }
  return { pos: Float32Array.from(pos), index: Uint16Array.from(index) };
}

/** the lines of a wheel: `tyre` ones are dark, the others the rim's */
export function wheelLines(look: WheelLook, r: number, width: number): { tyre: P3[][]; rim: P3[][] } {
  const tyre: P3[][] = [], rim: P3[][] = [];
  const at = (x: number, q: number, a: number): P3 => [x, Math.cos(a) * r * q, Math.sin(a) * r * q];
  for (const side of [-1, 1]) {
    const x = side * width * 0.5;
    tyre.push(ring(x * 0.95, r * 0.955));
    const face = x * 0.99;
    rim.push(ring(face, r * look.rim));
    if (look.wire) {
      // deep in the rim, each spoke leaves the hub on a slant and crosses its neighbours
      rim.push(ring(face * 0.86, r * look.rim * 0.86, 20), ring(face * 0.9, r * 0.11, 8));
      for (let k = 0; k < look.spokes; k++) {
        const a = (k / look.spokes) * 2 * Math.PI, lean = k % 2 ? 0.55 : -0.55;
        rim.push([at(face * 0.9, 0.11, a), at(face * 0.86, look.rim * 0.86, a + lean)]);
      }
    } else if (look.star) {
      // both edges of each spoke, from the notch it shares with the next one out to the rim
      const step = Math.PI / look.spokes, tip = look.blades ? 0.46 : 0.24;
      for (let k = 0; k < look.spokes; k++) for (const s of [-1, 1]) {
        const a = k * 2 * step;
        rim.push([at(face * 0.9, look.rim * 0.36, a + s * step), at(face * 0.97, look.rim * 0.95, a + s * step * tip)]);
      }
      rim.push(ring(face * 0.96, r * 0.12, 8));
    } else if (look.spokes) {
      rim.push(ring(face * 0.96, r * 0.13, 10));
      for (let k = 0; k < look.spokes; k++) {
        const a = (k / look.spokes) * 2 * Math.PI;
        // twin: a spoke leaves the hub together with the other of its pair
        const lean = look.twin ? ((k % 2 ? -1 : 1) * Math.PI) / look.spokes : 0;
        rim.push(lean ? [at(face * 0.96, 0.13, a + lean), at(face * 0.97, look.rim * 0.42, a + lean * 0.8), at(face, look.rim, a)] : [at(face * 0.96, 0.13, a), at(face, look.rim, a)]);
      }
    } else {
      // pressed steel: the well of the disc, the hub cap, four studs to show it turning
      rim.push(ring(face * 0.94, r * look.rim * 0.68, 20), ring(face, r * look.rim * 0.3, 10));
      for (let k = 0; k < 4; k++) {
        const a = ((k + 0.5) / 4) * 2 * Math.PI;
        rim.push([at(face * 0.96, look.rim * 0.42, a), at(face * 0.96, look.rim * 0.58, a)]);
      }
    }
  }
  for (let k = 0; k < look.grooves; k++) tyre.push(ring(((k + 0.5) / look.grooves - 0.5) * width * 0.66, r * 1.003));
  return { tyre, rim };
}
