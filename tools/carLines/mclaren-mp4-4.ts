import type { CarDrawing } from './encode';
import type { V3 } from './views';
import { HandMade, type P2, type Section } from './build';

/**
 * McLaren MP4/4 (1988), drawn by hand on the cross-sections of the 3D model
 * "McLaren MP4/4 1978" (the year in its title is wrong) by Ricardo_PG
 * (CC BY 4.0). Scaled by one factor to the published wheelbase of 2875 mm,
 * that model is 4.38 m long (published 4.394). Two photographs of a car in a
 * museum, solved together from its wheels (3 px off on average), agree with
 * its rear wing and roll hoop to 2-5 cm. Changed from the model:
 *  - it has no driver and no mirrors
 *  - its front flaps lie flat, the real ones stand up
 *  - its roll hoop, windscreen, tail and the outer edge of its sidepods are 3-5 cm low
 *  - the end plates of its rear wing miss the step in their lower edge
 *  - the spike under those plates is half as deep
 * The paint is only hinted at: nose, front wing, sidepods and spine white, the
 * scuttle, the tail and the plates of the rear wing in the colour of the car.
 * Left out: the sponsors, the real pattern of the paint, the numbers, the inside.
 *
 * What makes it this car: the lowest body of its time with the driver lying
 * back in it, a bare hoop over his head instead of an air intake, long flat
 * sidepods with a square mouth and a cooling exit in the side, a spine that
 * falls to the gearbox, big plain end plates.
 *
 * The rear wing is as high as the photographs say (0.98 m); the height of the
 * car's data, 0.84, is wrong (published 0.94) but the physics reads it.
 *
 * z: front axle 1.4375, rear axle -1.4375. y from the ground.
 */
const F = 1.4375, R = -1.4375;

export function mclarenMp44(): CarDrawing {
  const c = new HandMade();

  // ---- nose and chassis: (0, bottom), foot, edge of the painted shell, side, shoulder, (0, top or cockpit floor)
  const tub = (z: number, yb: number, edge: P2, side: P2, top: P2, y: number): Section =>
    ({ z, p: [[0, yb], [edge[0] * 0.8, yb], edge, side, top, [0, y]] });
  // two shells that share a section where the paint changes: the outline changes colour with them
  const tip = [
    tub(2.38, 0.118, [0.044, 0.128], [0.05, 0.148], [0.034, 0.17], 0.176),
    tub(2.3, 0.1, [0.066, 0.11], [0.072, 0.152], [0.05, 0.188], 0.197),
    tub(2.1, 0.1, [0.092, 0.13], [0.102, 0.19], [0.068, 0.244], 0.257),
    tub(1.9, 0.1, [0.118, 0.17], [0.126, 0.225], [0.082, 0.3], 0.317),
    tub(1.7, 0.1, [0.155, 0.215], [0.148, 0.278], [0.096, 0.35], 0.372),
    tub(1.5, 0.1, [0.188, 0.262], [0.17, 0.33], [0.106, 0.4], 0.42),
  ];
  const scuttle = [
    tip[5],
    tub(1.27, 0.1, [0.218, 0.295], [0.195, 0.366], [0.118, 0.442], 0.468),
    tub(1.1, 0.1, [0.243, 0.322], [0.212, 0.394], [0.13, 0.466], 0.49),
    tub(0.87, 0.1, [0.272, 0.355], [0.238, 0.425], [0.2, 0.49], 0.505),
    tub(0.85, 0.1, [0.274, 0.358], [0.24, 0.428], [0.205, 0.492], 0.4),
    tub(0.55, 0.1, [0.32, 0.4], [0.27, 0.432], [0.228, 0.495], 0.35),
  ];
  c.loft(tip, 'second', false, 'front').along(4, 1).along(2, 1, 2.3).across(2.38, 1);
  const nose = c.loft(scuttle, 'body', false, 'back').along(4, 1, 1.5, 0.87).along(2, 1);
  // the joint of the nose
  nose.across(1.5, 3, 2, 5);

  // ---- sidepods, cockpit sides and engine cover, one skin:
  // (0, bottom), foot, side low, side high, crest, inner end of the flat top, flank, neck, (0, top)
  const skin = (z: number, yb: number, w: number, top: number, inner: P2, flank: P2, neck: P2, y: number): Section =>
    ({ z, p: [[0, yb], [w - 0.02, yb], [w - 0.004, yb + 0.03], [w, top - 0.035], [w - 0.045, top], inner, flank, neck, [0, y]] });
  const cockpit = [
    skin(0.56, 0.1, 0.645, 0.452, [0.33, 0.43], [0.27, 0.442], [0.228, 0.495], 0.35),
    skin(0.44, 0.1, 0.685, 0.458, [0.33, 0.434], [0.268, 0.446], [0.228, 0.496], 0.35),
    skin(0.2, 0.1, 0.695, 0.465, [0.33, 0.438], [0.265, 0.452], [0.228, 0.497], 0.35),
    skin(0.07, 0.1, 0.695, 0.468, [0.325, 0.44], [0.262, 0.464], [0.222, 0.51], 0.36),
  ];
  const cover = [
    skin(0.05, 0.1, 0.695, 0.468, [0.325, 0.44], [0.258, 0.472], [0.21, 0.52], 0.54),
    skin(-0.02, 0.1, 0.694, 0.47, [0.31, 0.445], [0.19, 0.56], [0.08, 0.692], 0.71),
    skin(-0.3, 0.1, 0.688, 0.472, [0.305, 0.446], [0.185, 0.558], [0.075, 0.686], 0.705),
    skin(-0.5, 0.102, 0.66, 0.47, [0.285, 0.447], [0.175, 0.552], [0.07, 0.67], 0.692),
    skin(-0.7, 0.108, 0.578, 0.462, [0.255, 0.447], [0.155, 0.545], [0.06, 0.642], 0.664),
    skin(-0.9, 0.118, 0.428, 0.45, [0.21, 0.448], [0.13, 0.532], [0.048, 0.608], 0.626),
    skin(-1.0, 0.128, 0.362, 0.443, [0.19, 0.448], [0.115, 0.52], [0.042, 0.585], 0.601),
    skin(-1.16, 0.15, 0.306, 0.432, [0.16, 0.445], [0.095, 0.496], [0.035, 0.542], 0.555),
    skin(-1.32, 0.19, 0.29, 0.422, [0.13, 0.438], [0.075, 0.468], [0.028, 0.5], 0.508),
    skin(-1.6, 0.215, 0.282, 0.408, [0.13, 0.42], [0.075, 0.43], [0.028, 0.442], 0.445),
  ];
  // the front half white, the tail in the colour of the car
  const skins = [...cockpit, ...cover], split = skins.findIndex((q) => q.z === -0.5);
  c.loft(skins.slice(0, split + 1), 'second', false, 'front').along(4, 1).along(2, 1).along(5, 2, -0.02).along(8, 1, -0.02);
  c.loft(skins.slice(split), 'body', false, 'back').along(4, 1).along(2, 1).along(5, 2, -0.5, -1.32).along(8, 1, -0.5, -1.32).across(-1.6, 1, 1, 8);
  // the lip of the cockpit: up behind the driver's shoulders to the foot of the hoop
  c.line([[0.205, 0.494, 0.85], [0.228, 0.497, 0.6], [0.228, 0.498, 0.2], [0.21, 0.522, 0.05], [0.08, 0.694, -0.02], [0, 0.712, -0.02]], 1, 'second');

  // ---- the mouth: square, open to the front, round at its outer corner
  const mouth = (d: number): V3[] => [[0.315, 0.43 - d, 0.645], [0.52, 0.448 - d, 0.635], [0.59 - d, 0.448 - d, 0.605], [0.642 - d, 0.415 - d, 0.565], [0.638 - d, 0.12 + d, 0.565], [0.59 - d, 0.1 + d, 0.605], [0.3, 0.1 + d, 0.645]];
  const lip = mouth(0);
  c.strip(lip.slice(0, 4), [[0.33, 0.43, 0.56], [0.5, 0.442, 0.56], [0.6, 0.452, 0.56], [0.645, 0.415, 0.56]], 1, 'second', false);
  c.line([...lip, lip[0]], 1, 'second');
  c.line(mouth(0.028), 2, 'second');

  // ---- where the air comes out: a recess in the side, deep in front, gone at the back
  const out = (z: number, y: number): V3 => [0.699, y, z];
  c.line([out(-0.18, 0.41), out(0.28, 0.41), out(0.28, 0.135), out(-0.02, 0.135)], 1, 'second');
  c.line([out(0.1, 0.41), out(0.1, 0.135)], 2, 'second');
  for (const z of [0.22, 0.16]) c.line([out(z, 0.394), out(z, 0.15)], 3, 'second');

  // ---- floor: a black plate wider than the car's waist, and the tunnel that rises behind it
  const floor: V3[] = [[0, 0.055, 0.62], [0.6, 0.055, 0.6], [0.69, 0.055, 0.5], [0.69, 0.055, -0.72], [0.6, 0.055, -1.0], [0.5, 0.06, -1.2], [0, 0.06, -1.2]];
  c.plate(floor, 2, 'trim', false);
  c.line(floor.slice(1, 6), 1, 'trim');
  c.strip([[0, 0.06, -1.2], [0, 0.11, -1.45], [0, 0.205, -1.74]], [[0.5, 0.06, -1.2], [0.5, 0.11, -1.45], [0.5, 0.205, -1.74]], 2, 'trim', false);
  c.line([[0.5, 0.06, -1.2], [0.5, 0.11, -1.45], [0.5, 0.205, -1.74], [0, 0.205, -1.74]], 1, 'trim');
  c.line([[0.5, 0.205, -1.74], [0.5, 0.06, -1.7], [0.5, 0.06, -1.2]], 2, 'trim');

  // ---- windscreen: a low wrap-round
  const base: V3[] = [[0, 0.474, 1.24], [0.075, 0.476, 1.18], [0.13, 0.472, 1.08], [0.178, 0.487, 0.93], [0.206, 0.494, 0.84]];
  c.strip(base, [[0, 0.645, 0.83], [0.065, 0.642, 0.83], [0.13, 0.622, 0.83], [0.18, 0.572, 0.832], [0.206, 0.494, 0.84]], 1, 'glass');

  // ---- driver, lying back: the helmet just over the sides; below it the shoulders and the wheel
  c.dome([0, 0.625, 0.2], [0.118, 0.13, 0.142], 'second', 5, 6);
  c.line([[0.11, 0.655, 0.245], [0.07, 0.662, 0.306], [0, 0.664, 0.328]], 2, 'second');
  c.line([[0.108, 0.6, 0.25], [0.07, 0.59, 0.31], [0, 0.586, 0.332]], 2, 'second');
  c.line([[0.215, 0.47, 0.2], [0.17, 0.51, 0.28], [0.08, 0.5, 0.36], [0, 0.49, 0.38]], 3, 'second');

  // ---- roll hoop: a bare arch, its foot running back into the spine
  const hoop = (d: number, z: number, lean: number): V3[] => [[0.075 - d, 0.7, z], [0.07 - d, 0.84 - d * 0.5, z - lean * 0.6], [0.048 - d * 0.7, 0.9 - d, z - lean], [0, 0.925 - d, z - lean]];
  c.strip(hoop(0, -0.02, 0.02), [[0.07, 0.69, -0.19], [0.066, 0.835, -0.115], [0.046, 0.895, -0.085], [0, 0.92, -0.08]], 1, 'second', false);
  c.strip(hoop(0, -0.02, 0.02), hoop(0.024, -0.02, 0.02), 1, 'second', false);
  c.line(hoop(0, -0.02, 0.02), 1, 'second').line(hoop(0.024, -0.02, 0.02), 2, 'second');
  c.line([[0.07, 0.69, -0.19], [0.066, 0.835, -0.115], [0.046, 0.895, -0.085], [0.048, 0.9, -0.04]], 1, 'second');

  // ---- mirrors on the shoulders of the screen
  c.plate([[0.262, 0.535, 0.83], [0.355, 0.54, 0.82], [0.355, 0.592, 0.82], [0.262, 0.585, 0.83]], 1, 'body');
  c.line([[0.228, 0.49, 0.8], [0.29, 0.537, 0.826]], 2);

  // ---- front wing: wide and straight, a deep main plane and one flap, plates that rise back to the tyres
  c.foil([[0.07, 0.098], [0.722, 0.098]].map(([x, y]) => ({ x, le: [2.3, y] as P2, te: [2.045, y + 0.024] as P2, thick: 0.03 })), 1, 'second');
  c.foil([0.1, 0.722].map((x) => ({ x, le: [2.05, 0.138] as P2, te: [1.925, 0.196] as P2 })), 1, 'second');
  c.plate([[0.735, 0.062, 2.3], [0.735, 0.15, 2.32], [0.735, 0.26, 2.13], [0.735, 0.44, 1.8], [0.735, 0.4, 1.775], [0.735, 0.062, 1.69]], 1, 'second');

  // ---- rear wing: three planes between two big plain plates, on two posts
  c.foil([0, 0.49].map((x) => ({ x, le: [-1.6, 0.735] as P2, te: [-1.81, 0.782] as P2, thick: 0.03 })), 1, 'body');
  c.foil([0, 0.49].map((x) => ({ x, le: [-1.8, 0.765] as P2, te: [-1.92, 0.838] as P2, thick: 0.02 })), 2, 'body');
  c.foil([0, 0.49].map((x) => ({ x, le: [-1.91, 0.832] as P2, te: [-2.0, 0.968] as P2 })), 1, 'second');
  c.plate([[0.5, 0.445, -1.86], [0.5, 0.45, -2.01], [0.5, 0.98, -2.01], [0.5, 0.98, -1.5], [0.5, 0.52, -1.5], [0.5, 0.44, -1.54], [0.5, 0.415, -1.68], [0.5, 0.36, -1.735], [0.5, 0.36, -1.765], [0.5, 0.43, -1.8]], 1, 'body');
  c.plate([[0.04, 0.2, -1.62], [0.04, 0.745, -1.62], [0.04, 0.765, -1.75], [0.04, 0.2, -1.7]], 1, 'trim');

  // ---- gearbox, under the end of the bodywork
  c.loft([{ z: -1.4, p: [[0, 0.12], [0.16, 0.12], [0.16, 0.36], [0, 0.38]] }, { z: -1.8, p: [[0, 0.13], [0.085, 0.13], [0.085, 0.32], [0, 0.33]] }], 'trim').across(-1.8, 1).along(2, 2, -1.6);

  // ---- suspension: thin arms in the open air
  const arm = (a: V3, b: V3, rank: 1 | 2 = 1): void => { c.line([a, b], rank, 'trim'); };
  const up: V3 = [0.72, 0.41, F], low: V3 = [0.72, 0.225, F];
  arm(up, [0.165, 0.33, 1.67]); arm(up, [0.2, 0.335, 1.23]); arm(low, [0.13, 0.13, 1.66]); arm(low, [0.19, 0.12, 0.95]);
  arm([0.7, 0.26, F], [0.19, 0.36, 1.4], 2); arm([0.72, 0.35, 1.52], [0.15, 0.27, 1.72], 2);
  const ru: V3 = [0.67, 0.42, R], rl: V3 = [0.67, 0.21, R];
  arm(ru, [0.28, 0.38, -1.2]); arm(ru, [0.16, 0.34, -1.68]); arm(rl, [0.29, 0.2, -1.16]); arm(rl, [0.1, 0.17, -1.76]);
  arm([0.67, 0.31, R], [0.16, 0.29, R], 2);

  // the one lamp a Formula 1 car has: red, on the gearbox
  const lamp: V3[] = [[0, 0.225, -1.806], [0.032, 0.225, -1.806], [0.032, 0.295, -1.806], [0, 0.295, -1.806]];
  return {
    id: 'mclaren-mp4-4',
    credit: {
      title: 'McLaren MP4/4 1978', author: 'Ricardo_PG',
      source: 'https://sketchfab.com/3d-models/mclaren-mp44-1978-bb4fe0e40ee740d38be4696c1a75a05d',
      licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
    },
    // 13-inch wheels in tall slick tyres
    wheel: { rim: 0.54, spokes: 6, grooves: 0 },
    shells: c.shells, lines: c.lines,
    lamps: { head: [], tail: [lamp], reverse: [], beam: [0.4, 2.3] },
  };
}
