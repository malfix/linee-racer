import type { CarDrawing } from './encode';
import type { V3 } from './views';
import { HandMade, type P2, type Section } from './build';

/**
 * Lotus 49C (1970), drawn by hand on the cross-sections of the 3D model
 * "Formula 1 || Lotus 49c" by dark_igorek (CC BY 4.0), brought by one factor
 * to the published wheelbase of 2489 mm. Compared with a side drawing scaled
 * on the wheelbase and with eight photographs. Changed from the model:
 *  - its exhausts are 10 cm shorter: the car is then as long as published
 *  - its rear wing rises 5 cm more towards the back, to the height of the roll hoop
 *  - the wheels are where the published tracks put them, 3-5 cm nearer the car
 *  - it has no driver
 * Left out: the sponsors, the numbers, the inside, the cables, the water pipe
 * on one side only. The paint is only hinted at: nose and front wings light,
 * the rest in the colour of the car over a white foot.
 *
 * What makes it this car: a cigar with no sidepods, whose engine is bare
 * behind the driver and carries the rear wheels; a wide flat nose with an oval
 * mouth, two black triangles on top and a flat wing each side; three narrow
 * planes one above the other between leaf-shaped plates; a tall bare hoop.
 *
 * The small red lamp on the bracket of the extinguisher is a liberty: cars had
 * none in 1970, but in the game the others must be seen braking at night.
 *
 * z: front axle 1.2445, rear axle -1.2445. y from the ground.
 */
const F = 1.2445, R = -1.2445;

export function lotus49(): CarDrawing {
  const c = new HandMade();

  // ---- body: (0, bottom), foot, low side, side, waist, upper side, shoulder, top, (0, top)
  const tub = (z: number, yb: number, foot: number, a: P2, b: P2, w: P2, u: P2, s: P2, t: P2, y: number): Section =>
    ({ z, p: [[0, yb], [foot, yb + 0.006], a, b, w, u, s, t, [0, y]] });
  // the gold of the nose ends half way between the mouth and the front wheels
  const paint = tub(1.82, 0.079, 0.195, [0.282, 0.136], [0.327, 0.212], [0.342, 0.297], [0.3, 0.36], [0.235, 0.395], [0.13, 0.416], 0.422);
  const front = [
    tub(2.135, 0.115, 0.15, [0.205, 0.128], [0.235, 0.165], [0.245, 0.215], [0.235, 0.27], [0.19, 0.302], [0.1, 0.318], 0.322),
    tub(2.09, 0.094, 0.175, [0.244, 0.142], [0.281, 0.2], [0.288, 0.25], [0.262, 0.298], [0.205, 0.325], [0.11, 0.338], 0.342),
    tub(2.0, 0.084, 0.18, [0.262, 0.147], [0.302, 0.215], [0.31, 0.28], [0.272, 0.327], [0.21, 0.35], [0.115, 0.363], 0.368),
    paint,
  ];
  const side: [P2, P2, P2] = [[0.3, 0.125], [0.37, 0.201], [0.392, 0.3]];
  const back = [
    paint,
    tub(1.62, 0.078, 0.2, [0.297, 0.128], [0.347, 0.208], [0.375, 0.305], [0.335, 0.388], [0.255, 0.44], [0.14, 0.466], 0.473),
    tub(1.45, 0.079, 0.2, [0.309, 0.121], [0.36, 0.204], [0.389, 0.305], [0.385, 0.405], [0.3, 0.476], [0.155, 0.502], 0.514),
    tub(1.27, 0.079, 0.2, [0.313, 0.12], [0.367, 0.202], [0.39, 0.305], [0.43, 0.425], [0.355, 0.507], [0.18, 0.533], 0.545),
    tub(1.13, 0.079, 0.2, [0.313, 0.12], [0.369, 0.201], [0.391, 0.3], [0.43, 0.44], [0.345, 0.512], [0.18, 0.546], 0.56),
    tub(0.95, 0.08, 0.2, ...side, [0.403, 0.432], [0.33, 0.5], [0.2, 0.556], 0.573),
    tub(0.78, 0.08, 0.2, ...side, [0.381, 0.405], [0.333, 0.493], [0.235, 0.56], 0.583),
    tub(0.64, 0.08, 0.2, ...side, [0.381, 0.402], [0.336, 0.495], [0.256, 0.56], 0.585),
    tub(0.62, 0.08, 0.2, ...side, [0.381, 0.402], [0.336, 0.495], [0.258, 0.56], 0.42),
    tub(-0.28, 0.08, 0.2, ...side, [0.381, 0.402], [0.34, 0.496], [0.262, 0.562], 0.42),
    tub(-0.3, 0.08, 0.2, ...side, [0.381, 0.402], [0.34, 0.496], [0.262, 0.562], 0.595),
    tub(-0.475, 0.08, 0.2, ...side, [0.383, 0.403], [0.341, 0.497], [0.263, 0.563], 0.605),
  ];
  const nose = c.loft(front, 'second', false, 'front');
  nose.along(4, 1).along(6, 1).along(2, 2).across(2.09, 1, 4);
  // red above the waist, white under it: two surfaces, each closed at the waist
  const hull = c.loft(back.map(({ z, p }): Section => ({ z, p: [[0, p[4][1]], ...p.slice(4)] })), 'body', false, 'back');
  const foot = c.loft(back.map(({ z, p }): Section => ({ z, p: [...p.slice(0, 5), [0, p[4][1]]] })), 'second', false, 'back');
  foot.along(2, 1).across(-0.475, 1, 1, 4);
  // the waist of the nose climbs over the arm of the suspension and runs out along the side
  hull.along(2, 1).along(3, 2, 1.62, 0.78).along(4, 1, 0.64, -0.475).across(1.82, 1, 1).across(1.13, 2, 2).across(-0.475, 1, 1);
  // the mouth: a wide oval, dark inside
  const lip = (k: number, z: number): V3[] => front[0].p.map(([x, y]): V3 => [x * k, 0.218 + (y - 0.218) * k, z]);
  c.line(lip(1, 2.137), 1, 'second').line(lip(0.84, 2.139), 1, 'trim');

  /** a point of the upper surface, a little above it */
  const all = [...front, ...back.slice(1)];
  const over = (x: number, z: number): V3 => {
    let i = 0;
    while (i + 2 < all.length && all[i + 1].z > z) i++;
    const a = all[i], b = all[i + 1], u = (a.z - z) / (a.z - b.z);
    const p = a.p.map((q, k): P2 => [q[0] + (b.p[k][0] - q[0]) * u, q[1] + (b.p[k][1] - q[1]) * u]);
    let j = p.length - 1;
    while (j > 5 && p[j - 1][0] < x) j--;
    const v = (x - p[j][0]) / (p[j - 1][0] - p[j][0]);
    return [x, p[j][1] + (p[j - 1][1] - p[j][1]) * v + 0.006, z];
  };
  // the two black triangles where the air of the radiator leaves
  const hole = ([[0.075, 1.575], [0.2, 1.585], [0.32, 1.565], [0.315, 1.4], [0.285, 1.21], [0.2, 1.34], [0.12, 1.47]] as P2[]).map(([x, z]) => over(x, z));
  c.line([...hole, hole[0]], 1);
  c.line([over(0.1, 1.55), over(0.3, 1.54), over(0.285, 1.27)], 2, 'trim');

  // ---- windscreen: one long wrap from the scuttle to behind the driver's shoulders
  const sill: V3[] = [[0, 0.592, 0.8], [0.12, 0.586, 0.765], [0.21, 0.573, 0.68], [0.26, 0.563, 0.5], [0.268, 0.562, 0.2], [0.268, 0.563, -0.08], [0.225, 0.58, -0.27]];
  const rim: V3[] = [[0, 0.722, 0.635], [0.09, 0.704, 0.635], [0.17, 0.672, 0.61], [0.224, 0.653, 0.48], [0.243, 0.645, 0.2], [0.243, 0.643, -0.08], [0.2, 0.606, -0.28]];
  c.strip(sill, rim, 1, 'glass', false).line([...sill, ...[...rim].reverse()], 1, 'glass');

  // ---- driver
  c.dome([0, 0.79, -0.22], [0.12, 0.132, 0.14], 'second', 5, 6);
  c.line([[0.112, 0.82, -0.18], [0.07, 0.827, -0.114], [0, 0.829, -0.092]], 2, 'second');
  c.line([[0.11, 0.765, -0.175], [0.07, 0.755, -0.11], [0, 0.751, -0.088]], 2, 'second');
  // ---- mirrors
  const disc = Array.from({ length: 8 }, (_, k): V3 => [0.325 + 0.048 * Math.cos((k * Math.PI) / 4), 0.608 + 0.048 * Math.sin((k * Math.PI) / 4), 0.29]);
  c.plate(disc, 2, 'chrome');
  c.line([[0.325, 0.656, 0.29], [0.325, 0.612, 0.385], [0.373, 0.608, 0.29]], 2, 'chrome');

  // ---- roll hoop: a bare tube with two stays to the engine
  const hoop: P2[] = [[0.188, 0.58], [0.186, 0.71], [0.122, 0.845], [0.082, 0.91], [0.042, 0.936], [0, 0.942]];
  c.line(hoop.map(([x, y]): V3 => [x, y, -0.45]), 1, 'chrome');
  c.line(hoop.map(([x, y]): V3 => [x * 0.83, y < 0.6 ? y : y - 0.026, -0.45]), 2, 'chrome');
  c.line([[0.125, 0.838, -0.47], [0.275, 0.515, -0.97]], 2, 'chrome');

  // ---- the engine in the open: two leaning heads and the block under them
  const block = (z: number): Section => ({ z, p: [[0, 0.09], [0.19, 0.09], [0.225, 0.3], [0.35, 0.375], [0.345, 0.45], [0.245, 0.56], [0.14, 0.52], [0, 0.52]] });
  c.loft([block(-0.5), block(-1.02)], 'trim').along(3, 2).along(5, 1).across(-0.5, 2, 2, 6).across(-1.02, 1, 1, 6);
  // eight trumpets
  c.loft([-0.565, -0.965].map((z): Section => ({ z, p: [[0.05, 0.52], [0.11, 0.52], [0.118, 0.708], [0.045, 0.708]] })), 'trim', true);
  for (const z of [-0.61, -0.715, -0.82, -0.925]) {
    c.line(Array.from({ length: 7 }, (_, k): V3 => [0.082 + 0.04 * Math.cos((k * Math.PI) / 3), 0.716, z + 0.04 * Math.sin((k * Math.PI) / 3)]), 2, 'chrome');
  }
  // four pipes a side into one, that runs out behind
  const tail: P2[] = [[-1.1, 0.2], [-1.62, 0.2], [-1.868, 0.275]];
  for (const z of [-0.6, -0.71, -0.82]) c.line([[0.345, 0.36, z], [0.435, 0.33, z - 0.03], [0.462, 0.255, z - 0.1], [0.42, 0.205, z - 0.26]], 2, 'chrome');
  c.line([[0.345, 0.36, -0.93], [0.42, 0.31, -0.96], [0.36, 0.22, -1.1]], 2, 'chrome');
  for (const d of [0.022, -0.022]) c.line([[0.42, 0.195 + d * 0.5, -0.86], ...tail.map(([z, y]): V3 => [0.335, y + d, z])], 1, 'chrome');
  c.line(Array.from({ length: 7 }, (_, k): V3 => [0.335 + 0.023 * Math.cos((k * Math.PI) / 3), 0.275 + 0.023 * Math.sin((k * Math.PI) / 3), -1.866]), 1, 'chrome');

  // ---- gearbox, the oil tank astride it, its radiator, the extinguisher
  c.loft([
    { z: -1.02, p: [[0, 0.1], [0.16, 0.1], [0.17, 0.42], [0, 0.44]] },
    { z: -1.4, p: [[0, 0.12], [0.12, 0.12], [0.13, 0.42], [0, 0.44]] },
    { z: -1.69, p: [[0, 0.13], [0.1, 0.13], [0.1, 0.36], [0, 0.38]] },
  ], 'trim').across(-1.69, 2).along(1, 2, -1.02);
  const tank = (z: number): Section => ({ z, p: [[0.11, 0.26], [0.2, 0.26], [0.255, 0.36], [0.26, 0.5], [0.22, 0.555], [0, 0.56], [0, 0.4], [0.11, 0.38]] });
  c.loft([tank(-1.3), tank(-1.62)], 'trim', true).across(-1.62, 1, 0, 5).along(4, 2);
  c.plate([[0, 0.6, -1.63], [0.145, 0.6, -1.63], [0.145, 0.735, -1.63], [0, 0.735, -1.63]], 1, 'trim');
  const flask: P2[] = [[0.02, 0.35], [0.04, 0.42], [0.04, 0.59], [0.02, 0.63]];
  c.strip(flask.map(([, y]): V3 => [0, y, -1.838]), flask.map(([x, y]): V3 => [x, y, -1.8]), 2, 'body', false);
  c.line([[0, 0.35, -1.8], ...flask.map(([x, y]): V3 => [x, y, -1.8]), [0, 0.635, -1.8]], 2);

  // ---- front wings: a flat plane each side of the nose
  c.foil([{ x: 0.315, le: [2.03, 0.185], te: [1.73, 0.285], thick: 0.03 }, { x: 0.772, le: [2.025, 0.18], te: [1.79, 0.252], thick: 0.03 }], 1, 'second');

  // ---- rear wing: three planes, each above and behind the one before, between two leaves
  const lift = ([z, y]: P2): P2 => [z, y + 0.012 + (-1.02 - z) * 0.05];
  const planes: [P2, P2][] = [[[-1.045, 0.628], [-1.41, 0.672]], [[-1.34, 0.705], [-1.58, 0.773]], [[-1.525, 0.808], [-1.768, 0.876]]];
  for (const [a, b] of planes) c.foil([0, 0.505].map((x) => ({ x, le: lift(a), te: lift(b), thick: 0.022 })), 1, 'body');
  const leaf: P2[] = [[-1.02, 0.635], [-1.09, 0.71], [-1.24, 0.79], [-1.43, 0.86], [-1.62, 0.893], [-1.79, 0.9], [-1.72, 0.8], [-1.57, 0.71], [-1.38, 0.645], [-1.18, 0.605], [-1.06, 0.606]];
  c.plate(leaf.map(lift).map(([z, y]): V3 => [0.512, y, z]), 1, 'body');
  c.line([[0.47, 0.82, -1.6], [0.06, 0.34, -1.69]], 2, 'trim');

  // ---- suspension in front: a broad rocker above, thin arms below
  const arm = (a: V3, b: V3, rank: 1 | 2 = 1): void => { c.line([a, b], rank, 'trim'); };
  c.plate([[0.61, 0.505, F + 0.03], [0.425, 0.475, F + 0.035], [0.425, 0.475, F - 0.115], [0.61, 0.505, F - 0.025]], 1, 'trim');
  const low: V3 = [0.6, 0.15, F];
  arm(low, [0.31, 0.13, 1.4]); arm(low, [0.31, 0.13, 1.05]); arm([0.61, 0.3, 1.33], [0.375, 0.3, 1.33], 2); arm([0.61, 0.5, F], low, 2);
  // ---- behind: two long rods a side from the body, the shaft, thin arms, the spring in the open
  const up: V3 = [0.555, 0.525, R + 0.07], heel: V3 = [0.565, 0.155, R + 0.07];
  arm(up, [0.385, 0.49, -0.47]); arm(heel, [0.36, 0.155, -0.3]);
  c.line([up, [0.555, 0.525, R - 0.13], heel, up], 2, 'trim');
  arm([0.555, 0.525, R - 0.02], [0.27, 0.5, R - 0.05], 2); arm([0.565, 0.15, R - 0.05], [0.12, 0.14, R - 0.05]);
  c.line([[0.58, 0.365, R], [0.16, 0.365, R], [0.16, 0.315, R], [0.58, 0.315, R]], 2, 'trim');
  c.line(Array.from({ length: 9 }, (_, k): V3 => { const t = k / 8, s = k % 2 ? 0.035 : -0.035; return [0.5 - 0.125 * t + s, 0.28 + 0.25 * t + s * 0.5, -1.12]; }), 3, 'chrome');

  const lamp: V3[] = [[0, 0.24, -1.846], [0.03, 0.24, -1.846], [0.03, 0.3, -1.846], [0, 0.3, -1.846]];
  return {
    id: 'lotus-49',
    credit: {
      title: 'Formula 1 || Lotus 49c', author: 'dark_igorek',
      source: 'https://sketchfab.com/3d-models/formula-1-lotus-49c-d08e707e8d4442469f3bfacd5d5d3441',
      licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
    },
    // four broad spokes in front, 13 inches; the 15-inch wheels behind have the same share of the tyre
    wheel: { rim: 0.59, spokes: 4, grooves: 0, star: true },
    shells: c.shells, lines: c.lines,
    lamps: { head: [], tail: [lamp], reverse: [], beam: [0.4, 2.1] },
  };
}
