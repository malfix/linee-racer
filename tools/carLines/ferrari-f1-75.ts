import type { CarDrawing } from './encode';
import type { V3 } from './views';
import { fair, HandMade, type P2, type Section } from './build';

/**
 * Ferrari F1-75, drawn by hand on the cross-sections of the 3D model "F1-75"
 * by edwardtsai8230 (CC BY 4.0). That model, scaled to a wheelbase of 3600 mm,
 * agrees with the limits of the 2022 rules and with the photographs of the car
 * at its launch to a few centimetres, with these exceptions, corrected here:
 *  - its rear wing ends 75 cm behind the axle, the rules stop at 68
 *  - its nose comes to a needle; the real one keeps its width up to the wing
 *  - the pillar of its halo stands 5 cm too far back
 *  - it has no driver and no cooling slats
 * Left out: the sponsors, the badges, the numbers, the inside.
 *
 * What makes it this car and not another of 2022: tall slab sides with a
 * crest along the top, behind it a bath scooped down to the engine cover, a
 * row of slats on the flank, the wide low mouth, an angular fin.
 *
 * z: front axle 1.8, rear axle -1.8. y from the ground.
 */
const F = 1.8, R = -1.8;
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

export function ferrariF175(): CarDrawing {
  const c = new HandMade();

  // ---- nose and chassis: (0, bottom), corner, side, edge, top corner, (0, top or cockpit floor)
  const tub = (z: number, yb: number, yt: number, w: number, floor = yt): Section =>
    ({ z, p: [[0, yb], [w * 0.8, yb], [w, yb + (yt - yb) * 0.25], [w, yt - 0.035], [w - 0.025, yt - 0.004], [0, floor]] });
  const nose = c.loft([
    tub(3.12, 0.134, 0.158, 0.046),
    tub(3.04, 0.128, 0.186, 0.084),
    tub(2.9, 0.155, 0.235, 0.104),
    tub(2.62, 0.215, 0.345, 0.114),
    tub(2.3, 0.28, 0.462, 0.13),
    tub(1.8, 0.33, 0.592, 0.163),
    tub(1.3, 0.342, 0.682, 0.212),
    tub(0.95, 0.33, 0.716, 0.262),
    tub(0.62, 0.35, 0.722, 0.31), tub(0.6, 0.35, 0.722, 0.312, 0.62), tub(0.42, 0.35, 0.715, 0.33, 0.55)], 'body');
  nose.along(4, 1, 3.12, 0.62).along(1, 2, 3.12, 0.95);

  // ---- sidepods and engine cover, one skin from the cockpit back:
  // foot of the side, side low, side high, crest out, crest in, bath out, bath, bath in, flank, shoulder, spine foot, top
  const skin = (z: number, ...p: P2[]): Section => ({ z, p });
  const cockpit = [
    skin(0.5, [0.46, 0.4], [0.705, 0.41], [0.712, 0.6], [0.685, 0.665], [0.62, 0.662], [0.53, 0.65], [0.43, 0.645], [0.345, 0.655], [0.325, 0.698], [0.295, 0.713], [0.2, 0.713], [0, 0.5]),
    skin(0.35, [0.57, 0.295], [0.74, 0.31], [0.746, 0.61], [0.732, 0.668], [0.65, 0.655], [0.56, 0.635], [0.46, 0.628], [0.37, 0.642], [0.345, 0.7], [0.31, 0.722], [0.2, 0.72], [0, 0.5]),
    skin(0.15, [0.69, 0.205], [0.764, 0.22], [0.766, 0.6], [0.752, 0.668], [0.69, 0.655], [0.605, 0.615], [0.52, 0.61], [0.4, 0.622], [0.36, 0.7], [0.3, 0.79], [0.2, 0.82], [0, 0.55]),
    skin(-0.06, [0.7, 0.15], [0.77, 0.19], [0.77, 0.59], [0.756, 0.66], [0.69, 0.645], [0.61, 0.578], [0.52, 0.56], [0.42, 0.575], [0.36, 0.71], [0.29, 0.8], [0.13, 0.838], [0, 0.838]),
  ];
  const cover = [
    skin(-0.08, [0.7, 0.15], [0.77, 0.19], [0.77, 0.59], [0.756, 0.66], [0.69, 0.645], [0.61, 0.575], [0.52, 0.557], [0.42, 0.572], [0.36, 0.708], [0.29, 0.8], [0.125, 0.84], [0.026, 1.05]),
    skin(-0.4, [0.7, 0.15], [0.752, 0.19], [0.752, 0.55], [0.738, 0.618], [0.68, 0.605], [0.61, 0.52], [0.54, 0.495], [0.435, 0.53], [0.35, 0.68], [0.24, 0.8], [0.095, 0.845], [0.018, 1.05]),
    skin(-0.62, [0.655, 0.15], [0.705, 0.2], [0.71, 0.51], [0.694, 0.573], [0.635, 0.56], [0.575, 0.488], [0.51, 0.464], [0.415, 0.5], [0.315, 0.65], [0.205, 0.775], [0.085, 0.825], [0.012, 1.045]),
    skin(-0.85, [0.6, 0.15], [0.63, 0.25], [0.66, 0.46], [0.644, 0.523], [0.58, 0.512], [0.52, 0.463], [0.46, 0.448], [0.385, 0.475], [0.265, 0.62], [0.16, 0.74], [0.07, 0.78], [0.01, 0.992]),
    skin(-1.15, [0.44, 0.19], [0.475, 0.28], [0.525, 0.4], [0.516, 0.455], [0.455, 0.46], [0.4, 0.443], [0.355, 0.44], [0.29, 0.455], [0.19, 0.57], [0.11, 0.655], [0.045, 0.71], [0.008, 0.925]),
    skin(-1.45, [0.235, 0.25], [0.265, 0.32], [0.315, 0.39], [0.305, 0.44], [0.28, 0.458], [0.25, 0.468], [0.22, 0.478], [0.19, 0.49], [0.14, 0.56], [0.095, 0.61], [0.04, 0.65], [0.006, 0.857]),
    skin(-1.62, [0.15, 0.26], [0.16, 0.34], [0.175, 0.4], [0.165, 0.45], [0.155, 0.48], [0.15, 0.5], [0.145, 0.52], [0.135, 0.54], [0.115, 0.585], [0.085, 0.62], [0.035, 0.64], [0.005, 0.815]),
    skin(-1.76, [0.1, 0.27], [0.11, 0.34], [0.12, 0.4], [0.12, 0.45], [0.115, 0.48], [0.11, 0.5], [0.105, 0.52], [0.1, 0.535], [0.09, 0.565], [0.07, 0.595], [0.03, 0.62], [0, 0.69]),
  ];
  const body = c.loft([...cockpit, cover[0], ...fair(cover.slice(1, 6)), cover[6], cover[7]], 'body');
  body.along(11, 1, -0.08).along(7, 2, -0.08, -1.62);
  // the crest starts from the corner of the mouth; the foot of the slab side passes under the mouth to the
  // chassis, a hair off the surface because it runs beside the edge of the floor
  c.line([[0.675, 0.658, 0.65], ...body.s.map((q): V3 => [q.p[3][0], q.p[3][1], q.z])], 1);
  c.line([[0.308, 0.432, 0.85], [0.465, 0.412, 0.745], [0.6, 0.4, 0.635], [0.703, 0.42, 0.54], ...body.s.map((q): V3 => [q.p[1][0] + 0.005, q.p[1][1], q.z])], 1);
  // the slats that let the hot air out, on the flank above the bath
  const on = (z: number, a: number, t: number): V3 => {
    const i = body.s.findIndex((q) => q.z < z), s = body.s[i - 1], e = body.s[i], k = (s.z - z) / (s.z - e.z);
    const p = (j: number, n: 0 | 1): number => mix(s.p[j][n], e.p[j][n], k);
    return [mix(p(a, 0), p(a + 1, 0), t) + 0.004, mix(p(a, 1), p(a + 1, 1), t) + 0.004, z];
  };
  for (let k = 0; k < 6; k++) { const z = -0.28 - k * 0.11; c.line([on(z, 7, 0.3), on(z - 0.01, 8, 0), on(z - 0.045, 8, 0.75)], 2); }

  // ---- the mouth: two lips, from the chassis out and back to the side
  const upper: V3[] = [[0.3, 0.655, 0.88], [0.45, 0.665, 0.85], [0.58, 0.667, 0.77], [0.675, 0.655, 0.65], [0.712, 0.61, 0.53]];
  const lower: V3[] = [[0.3, 0.535, 0.88], [0.45, 0.525, 0.85], [0.58, 0.52, 0.77], [0.675, 0.53, 0.65], [0.712, 0.57, 0.53]];
  c.strip(upper, [[0.325, 0.69, 0.5], [0.43, 0.645, 0.5], [0.53, 0.65, 0.5], [0.655, 0.668, 0.45], [0.738, 0.56, 0.4]], 2, 'body', false);
  c.strip(lower, [[0.31, 0.29, 0.8], [0.47, 0.25, 0.62], [0.6, 0.36, 0.46], [0.7, 0.4, 0.43], [0.738, 0.56, 0.4]], 2, 'body', false);
  c.line([...upper, ...[...lower].reverse()], 1);

  // ---- cockpit: its front lip, the sides that protect the head
  c.line([[0.2, 0.714, 0.5], [0.13, 0.722, 0.6], [0, 0.724, 0.63]], 1).line([[0.2, 0.714, 0.5], [0.2, 0.722, 0.35], [0.2, 0.82, 0.15], [0.13, 0.84, -0.06]], 2);
  c.dome([0, 0.785, 0.13], [0.118, 0.13, 0.14], 'second', 4, 5);
  c.line([[0.105, 0.765, 0.19], [0.07, 0.755, 0.245], [0, 0.75, 0.268]], 2, 'second');

  // ---- halo: a pillar and a ring
  c.loft([[0.95, 0.712, 0.735], [0.85, 0.755, 0.8], [0.76, 0.83, 0.888], [0.68, 0.875, 0.93]].map(([z, a, b]) => ({ z, p: [[0, a], [0.016, a], [0.016, b], [0, b]] as P2[] })), 'trim').along(2, 1, 0.95, 0.68, 'chrome');
  const tube = (z: number, i: number, o: number, y: number, h = 0.045): Section => ({ z, p: [[i, y - h], [o - 0.012, y - h], [o, y - h / 2], [o - 0.012, y], [i, y]] });
  c.loft([
    tube(0.7, 0, 0.03, 0.93), tube(0.63, 0.012, 0.09, 0.937), tube(0.52, 0.085, 0.16, 0.936), tube(0.4, 0.165, 0.226, 0.922),
    tube(0.25, 0.215, 0.268, 0.892), tube(0.08, 0.228, 0.282, 0.848, 0.03), tube(-0.02, 0.23, 0.28, 0.818, 0.01),
  ], 'trim', true).along(2, 1, 0.7, -0.02, 'chrome');

  // ---- air intake: a tall triangle; the camera over it
  c.line([[0, 0.842, -0.075], [0.125, 0.842, -0.075], [0.07, 0.94, -0.075], [0.026, 1.05, -0.075], [0, 1.05, -0.075]], 1);
  c.plate([[0, 1.088, -0.1], [0.075, 1.088, -0.1], [0.075, 1.088, -0.2], [0, 1.088, -0.2]], 2, 'trim').line([[0, 1.088, -0.15], [0, 1.05, -0.15]], 2, 'trim');

  // ---- floor: a black apron from the foot of the sides to an edge just off the ground
  const edge: V3[] = [[0.6, 0.29, 0.98], [0.66, 0.2, 0.7], [0.775, 0.1, 0.42], [0.812, 0.06, 0.15], [0.81, 0.045, -0.15], [0.765, 0.045, -0.62], [0.7, 0.045, -1.1], [0.65, 0.05, -1.5]];
  c.strip([[0.26, 0.325, 0.98], [0.42, 0.3, 0.7], [0.6, 0.35, 0.42], [0.7, 0.21, 0.15], [0.7, 0.145, -0.15], [0.65, 0.145, -0.62], [0.46, 0.18, -1.1], [0.23, 0.24, -1.5]], edge, 2, 'trim', false);
  c.line(edge, 1, 'trim');
  // the fences at the mouths of its tunnels
  c.strip([[0.6, 0.29, 0.98], [0.66, 0.2, 0.7], [0.775, 0.1, 0.42]], [[0.6, 0.055, 1.0], [0.66, 0.055, 0.7], [0.775, 0.055, 0.42]], 1, 'trim');
  c.plate([[0.18, 0.335, 1.24], [0.18, 0.06, 1.3], [0.2, 0.06, 0.8], [0.2, 0.33, 0.8]], 2, 'trim');
  c.line([[0.42, 0.3, 1.04], [0.42, 0.06, 1.12]], 3, 'trim').line([[0.18, 0.335, 1.24], [0.42, 0.31, 1.04], [0.6, 0.29, 0.98]], 2, 'trim');

  // ---- diffuser: the arch one sees from behind
  c.strip([[0, 0.25, -1.5], [0.4, 0.23, -1.5], [0.44, 0.21, -1.5], [0.46, 0.12, -1.9]], [[0, 0.345, -2.27], [0.39, 0.34, -2.27], [0.43, 0.315, -2.27], [0.455, 0.1, -2.27]], 2, 'trim', false);
  c.line([[0, 0.345, -2.27], [0.39, 0.34, -2.27], [0.43, 0.315, -2.27], [0.455, 0.1, -2.27]], 1, 'trim');

  // ---- the one exhaust, and the crash structure with the lamp
  const pipe = (z: number, y: number, r: number): Section => ({ z, p: Array.from({ length: 6 }, (_, k): P2 => [r * Math.sin((k / 5) * Math.PI), y - r * Math.cos((k / 5) * Math.PI)]) });
  c.loft([pipe(-1.7, 0.555, 0.058), pipe(-2.36, 0.575, 0.055)], 'chrome').across(-2.36, 1);
  c.loft([{ z: -1.75, p: [[0, 0.3], [0.09, 0.3], [0.09, 0.44], [0, 0.44]] }, { z: -2.4, p: [[0, 0.335], [0.045, 0.335], [0.045, 0.415], [0, 0.415]] }], 'body').across(-2.4, 2);

  // ---- front wing: from the nose out in one sweep, four elements in a single surface
  const lead: V3[] = [[0, 0.122, 3.07], [0.12, 0.126, 3.045], [0.35, 0.134, 2.985], [0.62, 0.138, 2.86], [0.978, 0.15, 2.7]];
  const trail: V3[] = [[0, 0.2, 2.63], [0.12, 0.28, 2.62], [0.35, 0.29, 2.56], [0.62, 0.285, 2.45], [0.978, 0.2, 2.26]];
  const chord = (t: number): V3[] => lead.map((a, i): V3 => [a[0], mix(a[1], trail[i][1], t ** 1.25), mix(a[2], trail[i][2], t)]);
  c.strip(lead, chord(0.5), 2, 'trim', false).strip(chord(0.5), trail, 2, 'trim', false);
  c.line(lead, 1, 'chrome').line(trail.slice(1), 1, 'chrome');
  for (const [t, rank] of [[0.36, 1], [0.6, 2], [0.81, 2]] as const) c.line(chord(t).slice(1), rank, 'trim');
  c.plate([[0.99, 0.13, 2.74], [0.99, 0.455, 2.52], [0.99, 0.465, 2.24], [0.99, 0.175, 2.25]], 1, 'body');
  c.line([[0.998, 0.2, 2.68], [0.998, 0.2, 2.45], [0.998, 0.29, 2.25]], 3);

  // ---- rear wing: a sagging main plane, a straight flap, tips that roll into the end plates
  c.foil([[0, 0.775, 0.85], [0.25, 0.785, 0.855], [0.42, 0.83, 0.875], [0.565, 0.872, 0.895]].map(([x, a, b]) => ({ x, le: [-1.96, a] as P2, te: [-2.22, b] as P2, thick: 0.03 })), 1, 'chrome');
  c.foil([[0, 0.955], [0.25, 0.957], [0.565, 0.968]].map(([x, y]) => ({ x, le: [-2.215, 0.885] as P2, te: [-2.39, y] as P2 })), 1, 'chrome');
  c.strip(
    [[0.565, 0.872, -1.96], [0.605, 0.852, -1.965], [0.62, 0.81, -1.975], [0.58, 0.745, -1.99], [0.47, 0.63, -2.0], [0.435, 0.56, -2.0], [0.415, 0.41, -2.02]],
    [[0.565, 0.968, -2.39], [0.608, 0.95, -2.39], [0.625, 0.91, -2.39], [0.622, 0.8, -2.48], [0.475, 0.61, -2.46], [0.445, 0.54, -2.445], [0.42, 0.41, -2.41]], 1, 'trim');
  c.foil([0, 0.435].map((x) => ({ x, le: [-2.08, 0.455] as P2, te: [-2.2, 0.48] as P2 })), 2, 'trim');
  c.foil([0.06, 0.44].map((x) => ({ x, le: [-2.19, 0.495] as P2, te: [-2.33, 0.545] as P2 })), 2, 'trim');
  c.plate([[0.07, 0.6, -1.74], [0.07, 0.68, -1.86], [0.07, 0.775, -1.98], [0.07, 0.775, -2.04], [0.07, 0.68, -1.93], [0.07, 0.6, -1.83]], 2, 'trim');

  // ---- mirrors, and the winglets that arch over the front tyres
  c.plate([[0.5, 0.71, 0.62], [0.635, 0.72, 0.6], [0.635, 0.775, 0.6], [0.5, 0.765, 0.62]], 1, 'body');
  c.line([[0.32, 0.7, 0.7], [0.43, 0.7, 0.68], [0.5, 0.73, 0.62]], 2).line([[0.61, 0.718, 0.6], [0.615, 0.665, 0.62]], 2);
  c.strip([[0.63, 0.6, 1.98], [0.64, 0.7, 1.95], [0.68, 0.75, 1.93], [0.79, 0.77, 1.92]], [[0.63, 0.62, 1.64], [0.64, 0.74, 1.64], [0.68, 0.785, 1.64], [0.79, 0.8, 1.64]], 2, 'trim');

  // ---- suspension: carbon arms
  const arm = (a: V3, b: V3, rank: 1 | 2 = 1): void => { c.line([a, b], rank, 'trim'); };
  const up: V3 = [0.62, 0.52, F], low: V3 = [0.62, 0.35, F];
  arm(up, [0.15, 0.545, 2.02]); arm(up, [0.18, 0.52, 1.58]); arm(low, [0.15, 0.36, 1.97]); arm(low, [0.18, 0.36, 1.55]);
  arm([0.6, 0.4, F], [0.17, 0.585, 1.74], 2); arm([0.62, 0.46, 1.9], [0.15, 0.475, 2.0], 2);
  const ru: V3 = [0.62, 0.5, R], rl: V3 = [0.62, 0.25, R];
  arm(ru, [0.13, 0.5, -1.55]); arm(ru, [0.09, 0.44, -2.0]); arm(rl, [0.2, 0.28, -1.5]); arm(rl, [0.08, 0.33, -2.05]);
  arm([0.62, 0.365, R], [0.1, 0.37, R], 2); arm([0.58, 0.47, R], [0.17, 0.3, -1.5], 2);

  const lamp: V3[] = [[0, 0.35, -2.406], [0.03, 0.35, -2.406], [0.03, 0.402, -2.406], [0, 0.402, -2.406]];
  return {
    id: 'ferrari-f1-75',
    credit: {
      title: 'F1-75', author: 'edwardtsai8230',
      source: 'https://sketchfab.com/3d-models/f1-75-ee1ea75bea7142d9a9fd872e5e03c2ae',
      licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
    },
    // 18-inch wheels behind flat covers, slick tyres
    wheel: { rim: 0.64, spokes: 0, grooves: 0 },
    shells: c.shells, lines: c.lines,
    lamps: { head: [], tail: [lamp], reverse: [], beam: [0.4, 3.0] },
  };
}
