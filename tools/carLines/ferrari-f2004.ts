import type { CarDrawing } from './encode';
import type { V3 } from './views';
import { fair, HandMade, type P2, type Section } from './build';

/**
 * Ferrari F2004, drawn by hand: no 3D model with a clear licence exists.
 * From its published size (4545 x 1796 x 959 mm, wheelbase 3050), the limits
 * of the 2004 rules (front wing 1400 mm wide, rear wing 1000 mm and two upper
 * elements, body 1400 mm between the wheels) and what the car is known for:
 * a high nose dropping to a spoon-shaped front wing hung from two pylons, a
 * narrow keel, tall boards behind the front wheels, sidepods cut away
 * underneath and drawn in tight at the back, exhausts out of the top of the
 * bodywork, a deep engine cover. No sponsors, no badges.
 *
 * z: front axle 1.525, rear axle -1.525. y from the ground.
 */
const F = 1.525, R = -1.525;

export function ferrariF2004(): CarDrawing {
  const c = new HandMade();

  // ---- nose and chassis: (0, bottom) … side … (0, top); behind z = 0.62 the top is the cockpit
  const tub = (z: number, yb: number, yt: number, w: number, wb: number, wt: number, ys: number, floor = yt): Section =>
    ({ z, p: [[0, yb], [wb, yb + 0.004], [w, yb + (ys - yb) * 0.45], [w, ys], [wt, yt], [0, floor]] });
  const nose = c.loft(fair([
    tub(2.385, 0.262, 0.302, 0.05, 0.03, 0.03, 0.286),
    tub(2.33, 0.245, 0.338, 0.088, 0.055, 0.05, 0.305),
    tub(2.15, 0.258, 0.398, 0.118, 0.075, 0.07, 0.352),
    tub(1.88, 0.295, 0.462, 0.14, 0.09, 0.088, 0.415),
    tub(F, 0.318, 0.53, 0.165, 0.1, 0.112, 0.475),
    tub(1.15, 0.29, 0.585, 0.198, 0.11, 0.14, 0.525),
    tub(0.82, 0.22, 0.615, 0.24, 0.15, 0.175, 0.55),
  ]).concat([
    tub(0.66, 0.16, 0.628, 0.262, 0.19, 0.19, 0.565),
    tub(0.645, 0.15, 0.63, 0.264, 0.19, 0.192, 0.566, 0.6),
    tub(0.56, 0.12, 0.634, 0.275, 0.2, 0.222, 0.57, 0.5),
    tub(0.3, 0.1, 0.65, 0.29, 0.22, 0.226, 0.58, 0.48),
    tub(0.06, 0.1, 0.69, 0.3, 0.24, 0.21, 0.6, 0.5),
    tub(-0.1, 0.1, 0.742, 0.3, 0.24, 0.165, 0.62, 0.56),
    tub(-0.2, 0.1, 0.755, 0.3, 0.24, 0.13, 0.62, 0.74),
  ]), 'body');
  nose.along(4, 1).along(3, 2, 2.4, 0.4).across(2.385, 1).across(1.0, 3, 2, 5);
  // the cockpit: its front lip and the raised sides that protect the head
  c.line([[0.19, 0.628, 0.66], [0.1, 0.632, 0.7], [0, 0.634, 0.715]], 1);
  // the joint of the nose cone
  nose.across(1.88, 3, 1, 5);

  // ---- driver
  c.dome([0, 0.735, 0.1], [0.118, 0.13, 0.145], 'second');
  c.line([[0.1, 0.77, 0.16], [0.07, 0.775, 0.215], [0, 0.778, 0.24]], 2, 'second');
  c.line([[0.105, 0.715, 0.17], [0.07, 0.705, 0.22], [0, 0.7, 0.243]], 2, 'second');

  // ---- air intake over the head and the engine cover: a blade along the top
  const mouth: P2[] = [[0, 0.735], [0.075, 0.745], [0.118, 0.8], [0.1, 0.87], [0.05, 0.917], [0, 0.926]];
  const cover = c.loft([{ z: -0.13, p: mouth }, ...fair([
    { z: -0.24, p: [[0, 0.6], [0.26, 0.6], [0.2, 0.72], [0.13, 0.84], [0.062, 0.918], [0, 0.93]] },
    { z: -0.52, p: [[0, 0.5], [0.34, 0.5], [0.23, 0.635], [0.135, 0.765], [0.05, 0.878], [0, 0.893]] },
    { z: -0.85, p: [[0, 0.4], [0.31, 0.45], [0.2, 0.56], [0.112, 0.675], [0.036, 0.797], [0, 0.808]] },
    { z: -1.2, p: [[0, 0.28], [0.215, 0.36], [0.15, 0.46], [0.082, 0.565], [0.028, 0.68], [0, 0.69]] },
    { z: -1.55, p: [[0, 0.18], [0.13, 0.27], [0.105, 0.36], [0.066, 0.445], [0.024, 0.545], [0, 0.553]] },
    { z: -1.86, p: [[0, 0.2], [0.08, 0.24], [0.076, 0.3], [0.056, 0.355], [0.022, 0.41], [0, 0.415]] },
  ])], 'body');
  cover.across(-0.13, 1).along(4, 1, -0.13);
  c.line([[0, 0.835, -0.13], [0.108, 0.835, -0.13]], 3);
  // the roll hoop goes on to the headrest
  c.line([[0.118, 0.8, -0.13], [0.165, 0.742, -0.1], [0.21, 0.69, 0.06]], 1);
  // camera on top of the intake
  c.plate([[0, 0.957, -0.16], [0.075, 0.957, -0.16], [0.075, 0.957, -0.23], [0, 0.957, -0.23]], 2, 'trim');
  c.line([[0.02, 0.957, -0.19], [0.02, 0.926, -0.19]], 3, 'trim');

  // ---- sidepods: closed rings, inner bottom, round by the outside, inner top
  const pod = c.loft(fair([
    { z: 0.43, p: [[0.25, 0.235], [0.44, 0.215], [0.6, 0.28], [0.665, 0.4], [0.6, 0.512], [0.25, 0.53]] },
    { z: 0.2, p: [[0.25, 0.13], [0.46, 0.13], [0.64, 0.25], [0.695, 0.39], [0.615, 0.522], [0.24, 0.56]] },
    { z: -0.2, p: [[0.2, 0.075], [0.52, 0.075], [0.665, 0.2], [0.695, 0.36], [0.59, 0.512], [0.2, 0.575]] },
    { z: -0.6, p: [[0.15, 0.075], [0.47, 0.075], [0.6, 0.17], [0.625, 0.31], [0.505, 0.462], [0.15, 0.545]] },
    { z: -0.95, p: [[0.1, 0.075], [0.33, 0.075], [0.43, 0.15], [0.445, 0.26], [0.36, 0.385], [0.1, 0.46]] },
    { z: -1.25, p: [[0.08, 0.08], [0.2, 0.08], [0.26, 0.14], [0.27, 0.22], [0.225, 0.31], [0.08, 0.37]] },
    { z: -1.5, p: [[0.06, 0.09], [0.13, 0.09], [0.16, 0.14], [0.165, 0.2], [0.14, 0.26], [0.06, 0.3]] },
  ]), 'body', true);
  pod.across(0.43, 1, 0, 5, true).along(4, 1).along(2, 2).along(1, 2, 0.43, -1.25);
  // the inlet splitter and the panel joint of the cover
  c.line([[0.44, 0.215, 0.432], [0.45, 0.52, 0.432]], 3);
  pod.across(-0.2, 3, 2, 5);

  // ---- floor: a plate wider than the car's waist
  const floor: V3[] = [[0, 0.06, 0.62], [0.32, 0.06, 0.62], [0.7, 0.06, 0.34], [0.7, 0.06, -0.86], [0.5, 0.06, -1.12], [0.42, 0.06, -1.5], [0, 0.06, -1.5]];
  c.plate(floor, 2, 'trim', false);
  c.line(floor.slice(1, 6), 1, 'trim');

  // ---- flip-ups ahead of the rear wheels, with their fences
  c.strip([[0.43, 0.3, -0.62], [0.44, 0.31, -0.86], [0.42, 0.42, -1.08]], [[0.68, 0.24, -0.62], [0.69, 0.27, -0.86], [0.69, 0.44, -1.08]], 1, 'body');
  c.plate([[0.692, 0.07, -0.6], [0.692, 0.24, -0.6], [0.692, 0.31, -0.86], [0.692, 0.47, -1.1], [0.692, 0.2, -1.1], [0.692, 0.07, -0.98]], 1, 'body');

  // ---- exhausts out of the top of the bodywork
  const pipe = (z: number, y: number, r: number): Section => ({ z, p: Array.from({ length: 6 }, (_, k): P2 => [0.255 + r * Math.sin((k / 6) * 2 * Math.PI), y - r * Math.cos((k / 6) * 2 * Math.PI)]) });
  c.loft([pipe(-0.72, 0.52, 0.055), pipe(-0.86, 0.545, 0.048), pipe(-0.98, 0.56, 0.042)], 'trim', true).across(-0.98, 2, 0, 5, true, 'chrome');

  // ---- boards behind the front wheels, and the small ones by the sidepods
  c.strip([[0.235, 0.1, 1.22], [0.3, 0.09, 1.02], [0.42, 0.085, 0.84], [0.545, 0.085, 0.7]], [[0.25, 0.36, 1.18], [0.31, 0.43, 1.0], [0.43, 0.42, 0.84], [0.55, 0.36, 0.72]], 1, 'body');
  c.plate([[0.7, 0.065, 0.36], [0.7, 0.3, 0.42], [0.705, 0.4, 0.3], [0.7, 0.065, 0.12]], 2, 'body');

  // ---- mirrors
  c.plate([[0.36, 0.655, 0.6], [0.5, 0.665, 0.58], [0.5, 0.722, 0.58], [0.36, 0.71, 0.6]], 1, 'body');
  c.line([[0.225, 0.634, 0.52], [0.38, 0.655, 0.59]], 2);

  // ---- front wing: a spoon in the middle, two elements, end plates, two pylons
  const span: [number, number][] = [[0, 0.075], [0.17, 0.08], [0.29, 0.118], [0.4, 0.142], [0.688, 0.142]];
  c.foil(span.map(([x, y]) => ({ x, le: [2.42 - x * 0.05, y] as P2, te: [2.17, y + 0.03] as P2 })), 1, 'body');
  c.foil([[0.13, 0.115], [0.29, 0.155], [0.4, 0.18], [0.688, 0.18]].map(([x, y]) => ({ x, le: [2.19, y] as P2, te: [1.98, y + (x < 0.2 ? 0.05 : 0.1)] as P2 })), 1, 'second');
  c.plate([[0.7, 0.062, 2.44], [0.7, 0.19, 2.42], [0.7, 0.3, 2.14], [0.7, 0.31, 1.93], [0.7, 0.07, 1.93]], 1, 'body');
  c.line([[0.7, 0.066, 1.95], [0.745, 0.075, 2.02], [0.745, 0.075, 2.3], [0.7, 0.064, 2.4]], 2);
  c.plate([[0.062, 0.27, 2.33], [0.066, 0.09, 2.36], [0.066, 0.1, 2.2], [0.075, 0.27, 2.12]], 1, 'body');

  // ---- rear wing: two elements on top, one low, on end plates
  c.foil([0, 0.497].map((x) => ({ x, le: [-1.77, 0.79] as P2, te: [-1.985, 0.855] as P2, thick: 0.03 })), 1, 'second');
  c.foil([0, 0.497].map((x) => ({ x, le: [-1.97, 0.868] as P2, te: [-2.115, 0.946] as P2 })), 1, 'second');
  c.foil([0, 0.497].map((x) => ({ x, le: [-1.76, 0.365] as P2, te: [-1.98, 0.42] as P2 })), 1, 'body');
  c.plate([[0.5, 0.955, -1.72], [0.5, 0.955, -2.12], [0.5, 0.36, -2.12], [0.5, 0.25, -1.99], [0.5, 0.25, -1.86], [0.5, 0.42, -1.74]], 1, 'body');
  c.line([[0.5, 0.74, -1.725], [0.5, 0.74, -2.12]], 3);

  // ---- diffuser, and the crash structure that carries the lower wing and the lamp
  c.strip([[0, 0.06, -1.5], [0, 0.13, -1.75], [0, 0.23, -1.98]], [[0.42, 0.06, -1.5], [0.44, 0.13, -1.75], [0.44, 0.23, -1.98]], 2, 'trim');
  for (const x of [0.15, 0.3]) c.line([[x, 0.23, -1.98], [x, 0.11, -1.98], [x, 0.09, -1.7]], 3, 'trim');
  c.loft([{ z: -1.84, p: [[0, 0.24], [0.06, 0.24], [0.06, 0.37], [0, 0.38]] }, { z: -2.06, p: [[0, 0.27], [0.045, 0.27], [0.045, 0.365], [0, 0.365]] }], 'body').across(-2.06, 1).along(2, 2);

  // ---- suspension: carbon arms, thin lines in the open air
  const arm = (a: V3, b: V3, rank: 1 | 2 = 1): void => { c.line([a, b], rank, 'trim'); };
  const up: V3 = [0.585, 0.455, F], low: V3 = [0.585, 0.205, F];
  arm(up, [0.142, 0.47, 1.76]); arm(up, [0.185, 0.51, 1.28]); arm(low, [0.07, 0.29, 1.74]); arm(low, [0.08, 0.28, 1.26]);
  arm([0.56, 0.235, F], [0.15, 0.5, 1.5], 2); arm([0.585, 0.4, 1.62], [0.148, 0.42, 1.79], 2);
  const ru: V3 = [0.535, 0.45, R], rl: V3 = [0.535, 0.19, R];
  arm(ru, [0.12, 0.42, -1.27]); arm(ru, [0.09, 0.37, -1.74]); arm(rl, [0.15, 0.16, -1.24]); arm(rl, [0.07, 0.21, -1.8]);
  arm([0.53, 0.32, R], [0.1, 0.31, R], 2); arm([0.51, 0.23, R], [0.12, 0.44, -1.36], 2);

  // the one lamp a Formula 1 car has: red, low at the back
  const lamp: V3[] = [[0, 0.285, -2.066], [0.03, 0.285, -2.066], [0.03, 0.35, -2.066], [0, 0.35, -2.066]];
  return {
    id: 'ferrari-f2004',
    wheel: { rim: 0.56, spokes: 10, grooves: 4 },
    shells: c.shells, lines: c.lines,
    lamps: { head: [], tail: [lamp], reverse: [], beam: [0.4, 2.3] },
  };
}
